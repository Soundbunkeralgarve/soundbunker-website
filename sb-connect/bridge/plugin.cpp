#include "core.hpp"
#include "public.sdk/source/vst/vstsinglecomponenteffect.h"
#include "public.sdk/source/main/pluginfactory.h"
#include "base/source/fstreamer.h"
#include "pluginterfaces/vst/ivstparameterchanges.h"
#include "pluginterfaces/vst/ivstevents.h"
#include "pluginterfaces/vst/ivstmidicontrollers.h"
#include "pluginterfaces/vst/vsttypes.h"
using namespace Steinberg;using namespace Steinberg::Vst;
#include "studio_plugins.hpp"
namespace {
const FUID audioId(0x5342434E,0x41554431,0x82BC10A1,0x91E1FF01);
const FUID midiId(0x5342434E,0x4D494431,0x82BC10A1,0x91E1FF02);
class Bridge:public SingleComponentEffect {
 sb::Receiver receiver;sb::Resampler resampler;bool midiOnly=false;std::atomic<int32> channel{1};int32 playingChannel=1;
public:
 explicit Bridge(bool midiMode):midiOnly(midiMode){}
 static FUnknown* createAudio(void*){return static_cast<IAudioProcessor*>(new Bridge(false));}
 static FUnknown* createMidi(void*){return static_cast<IAudioProcessor*>(new Bridge(true));}
 tresult PLUGIN_API initialize(FUnknown* context) override {const auto result=SingleComponentEffect::initialize(context);if(result!=kResultOk)return result;if(!midiOnly)addAudioInput(STR16("Input"),SpeakerArr::kStereo);addAudioOutput(STR16("Output"),SpeakerArr::kStereo);if(midiOnly)addEventOutput(STR16("Remote MIDI"),16);if(!midiOnly)parameters.addParameter(new RangeParameter(STR16("Remote channel"),1,nullptr,1,8,1,7,ParameterInfo::kCanAutomate));return kResultOk;}
 tresult PLUGIN_API canProcessSampleSize(int32 size) override{return size==kSample32||size==kSample64?kResultTrue:kResultFalse;}
 tresult PLUGIN_API setActive(TBool active) override {if(active){receiver.start(midiOnly?49190:49169+channel.load());}else{receiver.stop();resampler.reset();}return kResultOk;}
 tresult PLUGIN_API terminate() override{receiver.stop();return SingleComponentEffect::terminate();}
 tresult PLUGIN_API setProcessing(TBool processing) override{if(!processing){receiver.audio.clear();resampler.reset();}return kResultOk;}
 uint32 PLUGIN_API getTailSamples() override{return midiOnly?kNoTail:kInfiniteTail;}
 tresult PLUGIN_API getState(IBStream* state) override{IBStreamer writer(state,kLittleEndian);return writer.writeInt32(channel.load())?kResultOk:kResultFalse;}
 tresult PLUGIN_API setState(IBStream* state) override{IBStreamer reader(state,kLittleEndian);int32 value=1;if(!reader.readInt32(value))return kResultFalse;channel.store(std::clamp(value,1,8));setParamNormalized(1,(channel.load()-1)/7.0);return kResultOk;}
 tresult PLUGIN_API process(ProcessData& data) override {
  if(data.inputParameterChanges)for(int32 n=0;n<data.inputParameterChanges->getParameterCount();n++){auto* changes=data.inputParameterChanges->getParameterData(n);if(changes&&changes->getParameterId()==1&&changes->getPointCount()){int32 offset;ParamValue value;if(changes->getPoint(changes->getPointCount()-1,offset,value)==kResultOk)channel.store(1+static_cast<int32>(std::round(std::clamp(value,0.0,1.0)*7)));}}
  if(playingChannel!=channel.load()){playingChannel=channel.load();receiver.select(49169+playingChannel);receiver.audio.clear();resampler.reset();}
  if(midiOnly&&data.outputEvents){sb::Midi m;int count=0;while(count++<1024&&receiver.midi.pop(m)){Event event{};event.busIndex=0;event.sampleOffset=0;event.flags=Event::kIsLive;const auto type=m.status&0xf0;const int16 ch=m.status&15;
   if(type==0x90&&m.b>0){event.type=Event::kNoteOnEvent;event.noteOn.channel=ch;event.noteOn.pitch=m.a;event.noteOn.velocity=m.b/127.f;event.noteOn.noteId=-1;}
   else if(type==0x80||type==0x90){event.type=Event::kNoteOffEvent;event.noteOff.channel=ch;event.noteOff.pitch=m.a;event.noteOff.velocity=m.b/127.f;event.noteOff.noteId=-1;}
   else if(type==0xa0){event.type=Event::kPolyPressureEvent;event.polyPressure.channel=ch;event.polyPressure.pitch=m.a;event.polyPressure.pressure=m.b/127.f;event.polyPressure.noteId=-1;}
   else{event.type=Event::kLegacyMIDICCOutEvent;event.midiCCOut.channel=static_cast<int8>(ch);event.midiCCOut.controlNumber=type==0xb0?m.a:type==0xc0?kCtrlProgramChange:type==0xd0?kAfterTouch:kPitchBend;event.midiCCOut.value=type==0xb0?m.b:m.a;event.midiCCOut.value2=m.b;}
   data.outputEvents->addEvent(event);
  }}
  if(data.numOutputs<1||data.outputs[0].numChannels<1)return kResultOk;auto& out=data.outputs[0];bool silent=true;
  for(int32 sample=0;sample<data.numSamples;sample++){sb::Stereo value=midiOnly?sb::Stereo{}:resampler.sample(receiver,processSetup.sampleRate>0?processSetup.sampleRate:48000);if(value.l!=0||value.r!=0)silent=false;for(int32 ch=0;ch<out.numChannels;ch++){const auto v=out.numChannels==1?(value.l+value.r)*.5f:ch==0?value.l:ch==1?value.r:0.f;if(data.symbolicSampleSize==kSample32)out.channelBuffers32[ch][sample]=v;else out.channelBuffers64[ch][sample]=v;}}
  out.silenceFlags=silent?((uint64(1)<<out.numChannels)-1):0;return kResultOk;
 }
};
}
BEGIN_FACTORY("SoundBunker Algarve","https://www.soundbunker.pt","bookings@soundbunker.pt",PFactoryInfo::kUnicode)
DEF_CLASS2(INLINE_UID_FROM_FUID(audioId),PClassInfo::kManyInstances,kVstAudioEffectClass,"SB Connect Audio Bridge",0,"Fx|Tools","0.1.0",kVstVersionString,Bridge::createAudio)
DEF_CLASS2(INLINE_UID_FROM_FUID(midiId),PClassInfo::kManyInstances,kVstAudioEffectClass,"SB Connect MIDI Bridge",0,"Instrument|Tools","0.1.0",kVstVersionString,Bridge::createMidi)
DEF_CLASS2(INLINE_UID_FROM_FUID(sessionId),PClassInfo::kManyInstances,kVstAudioEffectClass,"SoundBunker Connect Session",0,"Instrument|Tools","0.2.0",kVstVersionString,SessionBridge::create)
DEF_CLASS2(INLINE_UID_FROM_FUID(sendId),PClassInfo::kManyInstances,kVstAudioEffectClass,"SoundBunker Connect Send",0,"Fx|Tools","0.2.0",kVstVersionString,StudioSend::create)
END_FACTORY
