#include <AudioUnitSDK/AUEffectBase.h>
#include "core.hpp"

// Logic uses Audio Units. This adapter shares the same bounded localhost audio
// receiver and resampler as the VST3 build; it exposes no DAW or OS control.
class SBConnectAU final : public ausdk::AUEffectBase {
 sb::Receiver receiver;
 sb::Resampler resampler;
 int selected=1;
public:
 explicit SBConnectAU(AudioComponentInstance instance):AUEffectBase(instance,false){
  CreateElements();Globals()->UseIndexedParameters(1);SetParameter(0,1.f);
 }
 ~SBConnectAU() override{receiver.stop();}
 OSStatus GetParameterInfo(AudioUnitScope scope,AudioUnitParameterID id,AudioUnitParameterInfo& info) override{
  if(scope!=kAudioUnitScope_Global||id!=0)return kAudioUnitErr_InvalidParameter;
  info={};info.flags=kAudioUnitParameterFlag_IsReadable|kAudioUnitParameterFlag_IsWritable;
  FillInParameterName(info,CFSTR("Remote channel"),false);info.unit=kAudioUnitParameterUnit_Indexed;
  info.minValue=1;info.maxValue=8;info.defaultValue=1;return noErr;
 }
 UInt32 SupportedNumChannels(const AUChannelInfo** out) override{
  static const AUChannelInfo layouts[]={{1,1},{2,2}};if(out)*out=layouts;return 2;
 }
 OSStatus Initialize() override{
  const auto status=AUEffectBase::Initialize();if(status!=noErr)return status;
  selected=std::clamp(static_cast<int>(std::round(GetParameter(0))),1,8);
  resampler.reset();receiver.start(49169+selected);return noErr;
 }
 void Cleanup() override{receiver.stop();receiver.audio.clear();resampler.reset();AUEffectBase::Cleanup();}
 OSStatus Reset(AudioUnitScope scope,AudioUnitElement element) override{
  receiver.audio.clear();resampler.reset();return AUEffectBase::Reset(scope,element);
 }
 OSStatus ProcessBufferLists(AudioUnitRenderActionFlags& flags,const AudioBufferList&,AudioBufferList& output,UInt32 frames) AUSDK_RTSAFE override{
  const auto raw=GetParameter(0);const int channel=std::isfinite(raw)?std::clamp(static_cast<int>(std::round(raw)),1,8):1;
  if(channel!=selected){selected=channel;receiver.select(49169+selected);receiver.audio.clear();resampler.reset();}
  bool silent=true;const bool mono=GetNumberOfChannels()==1;
  for(UInt32 frame=0;frame<frames;frame++){
   const auto sample=resampler.sample(receiver,GetSampleRate());if(sample.l!=0||sample.r!=0)silent=false;
   UInt32 channelIndex=0;
   for(UInt32 b=0;b<output.mNumberBuffers;b++){auto& buffer=output.mBuffers[b];auto* values=static_cast<Float32*>(buffer.mData);
    for(UInt32 c=0;c<buffer.mNumberChannels;c++,channelIndex++)if(values)values[frame*buffer.mNumberChannels+c]=mono?(sample.l+sample.r)*.5f:channelIndex==0?sample.l:channelIndex==1?sample.r:0.f;
   }
  }
  if(silent)flags|=kAudioUnitRenderAction_OutputIsSilence;else flags&=~kAudioUnitRenderAction_OutputIsSilence;
  return noErr;
 }
};
AUSDK_COMPONENT_ENTRY(ausdk::AUBaseFactory,SBConnectAU)

#include <AudioUnitSDK/MusicDeviceBase.h>
#include "sender.hpp"
class SBConnectSessionAU final:public ausdk::MusicDeviceBase{
 std::array<sb::Receiver,8> receivers;std::array<sb::Resampler,8> resamplers;
public:
 explicit SBConnectSessionAU(AudioComponentInstance instance):MusicDeviceBase(instance,0,8){CreateElements();for(int n=0;n<8;n++){const auto name=CFStringCreateWithFormat(nullptr,nullptr,CFSTR("SB %d"),n+1);GetOutput(n)->SetName(name);CFRelease(name);}}
 ~SBConnectSessionAU() override{for(auto& r:receivers)r.stop();}
 bool StreamFormatWritable(AudioUnitScope scope,AudioUnitElement element) override{return scope==kAudioUnitScope_Output&&element<8;}
 bool CanScheduleParameters() const AUSDK_RTSAFE override{return false;}
 OSStatus HandleNoteOn(UInt8,UInt8,UInt8,UInt32) override{return noErr;}
 OSStatus HandleNoteOff(UInt8,UInt8,UInt8,UInt32) override{return noErr;}
 OSStatus Initialize() override{const auto status=MusicDeviceBase::Initialize();if(status!=noErr)return status;for(int n=0;n<8;n++)receivers[n].start(49170+n);return noErr;}
 void Cleanup() override{for(int n=0;n<8;n++){receivers[n].stop();receivers[n].audio.clear();resamplers[n].reset();}MusicDeviceBase::Cleanup();}
 OSStatus RenderBus(AudioUnitRenderActionFlags& flags,const AudioTimeStamp&,UInt32 bus,UInt32 frames) AUSDK_RTSAFE override{if(bus>=8)return kAudioUnitErr_InvalidElement;auto& buffers=GetOutput(bus)->GetBufferList();const auto format=GetOutput(bus)->GetStreamFormat();bool silent=true;for(UInt32 frame=0;frame<frames;frame++){const auto sample=resamplers[bus].sample(receivers[bus],format.mSampleRate);if(sample.l!=0||sample.r!=0)silent=false;for(UInt32 ch=0;ch<buffers.mNumberBuffers;ch++){auto* out=static_cast<Float32*>(buffers.mBuffers[ch].mData);if(out)out[frame]=format.mChannelsPerFrame==1?(sample.l+sample.r)*.5f:ch==0?sample.l:ch==1?sample.r:0.f;}}if(silent)flags|=kAudioUnitRenderAction_OutputIsSilence;else flags&=~kAudioUnitRenderAction_OutputIsSilence;return noErr;}
};
AUSDK_COMPONENT_ENTRY(ausdk::AUMusicDeviceFactory,SBConnectSessionAU)

class SBConnectSendAU final:public ausdk::AUEffectBase{
 sb::Sender sender;
public:
 explicit SBConnectSendAU(AudioComponentInstance instance):AUEffectBase(instance,false){CreateElements();}
 ~SBConnectSendAU() override{sender.stop();}
 UInt32 SupportedNumChannels(const AUChannelInfo** out) override{static const AUChannelInfo layouts[]={{1,1},{2,2}};if(out)*out=layouts;return 2;}
 OSStatus Initialize() override{const auto status=AUEffectBase::Initialize();if(status==noErr)sender.start(static_cast<uint32_t>(GetSampleRate()));return status;}
 void Cleanup() override{sender.stop();AUEffectBase::Cleanup();}
 OSStatus ProcessBufferLists(AudioUnitRenderActionFlags& flags,const AudioBufferList& input,AudioBufferList& output,UInt32 frames) AUSDK_RTSAFE override{Boolean playing=false,changed=false,cycling=false;Float64 position=0,cycleStart=0,cycleEnd=0,beat=0,tempo=120;CallHostTransportState(&playing,&changed,&position,&cycling,&cycleStart,&cycleEnd);CallHostBeatAndTempo(&beat,&tempo);for(UInt32 frame=0;frame<frames;frame++){float values[2]{};for(UInt32 ch=0;ch<2;ch++)if(input.mNumberBuffers){const auto& buffer=input.mBuffers[std::min<UInt32>(ch,input.mNumberBuffers-1)];if(buffer.mData)values[ch]=static_cast<const Float32*>(buffer.mData)[frame];}for(UInt32 ch=0;ch<output.mNumberBuffers;ch++)if(output.mBuffers[ch].mData)static_cast<Float32*>(output.mBuffers[ch].mData)[frame]=output.mNumberBuffers==1?(values[0]+values[1])*.5f:ch<2?values[ch]:0.f;sender.push(values[0],values[1],position+frame,playing?2:0,tempo);}return noErr;}
};
AUSDK_COMPONENT_ENTRY(ausdk::AUBaseFactory,SBConnectSendAU)
