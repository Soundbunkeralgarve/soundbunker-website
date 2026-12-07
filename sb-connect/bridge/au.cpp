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
