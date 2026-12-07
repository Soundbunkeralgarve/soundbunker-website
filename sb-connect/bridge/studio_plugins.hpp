#pragma once
#include "sender.hpp"
#include "pluginterfaces/vst/ivstprocesscontext.h"
namespace {
const FUID sessionId(0x5342434E,0x53545532,0x82BC10A1,0x91E1FF03);
const FUID sendId(0x5342434E,0x53454E32,0x82BC10A1,0x91E1FF04);
class SessionBridge final:public SingleComponentEffect{
 std::array<sb::Receiver,8> receivers;std::array<sb::Resampler,8> resamplers;
public:
 static FUnknown* create(void*){return static_cast<IAudioProcessor*>(new SessionBridge());}
 tresult PLUGIN_API initialize(FUnknown* context) override{auto result=SingleComponentEffect::initialize(context);if(result!=kResultOk)return result;const TChar* names[]={STR16("SB 1"),STR16("SB 2"),STR16("SB 3"),STR16("SB 4"),STR16("SB 5"),STR16("SB 6"),STR16("SB 7"),STR16("SB 8")};for(int n=0;n<8;n++)addAudioOutput(names[n],SpeakerArr::kStereo,n==0?kMain:kAux,n==0?BusInfo::kDefaultActive:0);addEventInput(STR16("MIDI"),16);return kResultOk;}
 tresult PLUGIN_API canProcessSampleSize(int32 size) override{return size==kSample32||size==kSample64?kResultTrue:kResultFalse;}
 uint32 PLUGIN_API getTailSamples() override{return kInfiniteTail;}
 tresult PLUGIN_API setActive(TBool active) override{for(int n=0;n<8;n++){if(active)receivers[n].start(49170+n);else{receivers[n].stop();resamplers[n].reset();}}return kResultOk;}
 tresult PLUGIN_API terminate() override{for(auto& r:receivers)r.stop();return SingleComponentEffect::terminate();}
 tresult PLUGIN_API setProcessing(TBool processing) override{if(!processing)for(int n=0;n<8;n++){receivers[n].audio.clear();resamplers[n].reset();}return kResultOk;}
 tresult PLUGIN_API getState(IBStream* state) override{IBStreamer writer(state,kLittleEndian);return writer.writeInt32(1)?kResultOk:kResultFalse;}
 tresult PLUGIN_API setState(IBStream* state) override{IBStreamer reader(state,kLittleEndian);int32 version;return reader.readInt32(version)?kResultOk:kResultFalse;}
 tresult PLUGIN_API process(ProcessData& data) override{for(int32 bus=0;bus<std::min<int32>(8,data.numOutputs);bus++){auto& out=data.outputs[bus];if(out.numChannels<1)continue;bool silent=true;for(int32 frame=0;frame<data.numSamples;frame++){const auto value=resamplers[bus].sample(receivers[bus],processSetup.sampleRate>0?processSetup.sampleRate:48000);if(value.l!=0||value.r!=0)silent=false;for(int32 ch=0;ch<out.numChannels;ch++){const auto sample=out.numChannels==1?(value.l+value.r)*.5f:ch==0?value.l:ch==1?value.r:0.f;if(data.symbolicSampleSize==kSample32)out.channelBuffers32[ch][frame]=sample;else out.channelBuffers64[ch][frame]=sample;}}out.silenceFlags=silent?((uint64(1)<<out.numChannels)-1):0;}return kResultOk;}
};
class StudioSend final:public SingleComponentEffect{
 sb::Sender sender;
public:
 StudioSend(){processContextRequirements.needTransportState().needTempo().needSystemTime();}
 static FUnknown* create(void*){return static_cast<IAudioProcessor*>(new StudioSend());}
 tresult PLUGIN_API initialize(FUnknown* context) override{auto result=SingleComponentEffect::initialize(context);if(result!=kResultOk)return result;addAudioInput(STR16("Cue input"),SpeakerArr::kStereo);addAudioOutput(STR16("Cue output"),SpeakerArr::kStereo);return kResultOk;}
 tresult PLUGIN_API canProcessSampleSize(int32 size) override{return size==kSample32||size==kSample64?kResultTrue:kResultFalse;}
 tresult PLUGIN_API setActive(TBool active) override{if(active)sender.start(static_cast<uint32_t>(processSetup.sampleRate>0?processSetup.sampleRate:48000));else sender.stop();return kResultOk;}
 tresult PLUGIN_API terminate() override{sender.stop();return SingleComponentEffect::terminate();}
 tresult PLUGIN_API getState(IBStream* state) override{IBStreamer writer(state,kLittleEndian);return writer.writeInt32(1)?kResultOk:kResultFalse;}
 tresult PLUGIN_API setState(IBStream* state) override{IBStreamer reader(state,kLittleEndian);int32 version;return reader.readInt32(version)?kResultOk:kResultFalse;}
 tresult PLUGIN_API process(ProcessData& data) override{if(data.numOutputs<1)return kResultOk;auto& out=data.outputs[0];auto* in=data.numInputs?&data.inputs[0]:nullptr;const uint32 flags=data.processContext?data.processContext->state:0;const double position=data.processContext?static_cast<double>(data.processContext->projectTimeSamples):0,tempo=data.processContext?data.processContext->tempo:120;bool silent=true;for(int32 frame=0;frame<data.numSamples;frame++){float values[2]{};for(int32 ch=0;ch<2;ch++)if(in&&in->numChannels>0){const int32 from=std::min(ch,in->numChannels-1);values[ch]=data.symbolicSampleSize==kSample32?in->channelBuffers32[from][frame]:static_cast<float>(in->channelBuffers64[from][frame]);}if(values[0]!=0||values[1]!=0)silent=false;for(int32 ch=0;ch<out.numChannels;ch++){const auto value=out.numChannels==1?(values[0]+values[1])*.5f:ch<2?values[ch]:0.f;if(data.symbolicSampleSize==kSample32)out.channelBuffers32[ch][frame]=value;else{double precise=value;if(in&&in->numChannels>0){if(out.numChannels==1){const auto l=in->channelBuffers64[0][frame],r=in->channelBuffers64[std::min<int32>(1,in->numChannels-1)][frame];precise=(l+r)*.5;}else if(ch<in->numChannels)precise=in->channelBuffers64[ch][frame];}out.channelBuffers64[ch][frame]=precise;}}if(processSetup.processMode!=kOffline)sender.push(values[0],values[1],position+frame,flags,tempo);}out.silenceFlags=silent?((uint64(1)<<out.numChannels)-1):0;return kResultOk;}
};
}
