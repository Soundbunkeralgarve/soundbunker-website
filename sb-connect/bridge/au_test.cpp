#ifdef NDEBUG
#undef NDEBUG
#endif
#include <AudioToolbox/AudioToolbox.h>
#include "core.hpp"
#include <cassert>
#include <iostream>
#include <vector>
static OSStatus silence(void*,AudioUnitRenderActionFlags* flags,const AudioTimeStamp*,UInt32,UInt32,AudioBufferList* data){for(UInt32 i=0;i<data->mNumberBuffers;i++)if(data->mBuffers[i].mData)std::memset(data->mBuffers[i].mData,0,data->mBuffers[i].mDataByteSize);*flags|=kAudioUnitRenderAction_OutputIsSilence;return noErr;}
int main(int argc,char** argv){
 CFBundleRef bundle=nullptr;
 if(argc>1){auto url=CFURLCreateFromFileSystemRepresentation(nullptr,reinterpret_cast<const UInt8*>(argv[1]),std::strlen(argv[1]),true);bundle=CFBundleCreate(nullptr,url);CFRelease(url);assert(bundle&&CFBundleLoadExecutable(bundle));const auto registerFactory=[&](const char* function,OSType type,OSType subtype,CFStringRef name){auto key=CFStringCreateWithCString(nullptr,function,kCFStringEncodingUTF8);auto factory=reinterpret_cast<AudioComponentFactoryFunction>(CFBundleGetFunctionPointerForName(bundle,key));CFRelease(key);assert(factory);AudioComponentDescription d{type,subtype,'Soun',0,0};assert(AudioComponentRegister(&d,name,512,factory));};registerFactory("SBConnectAUFactory",kAudioUnitType_Effect,'SBCA',CFSTR("SoundBunker: Audio Bridge"));registerFactory("SBConnectSessionAUFactory",kAudioUnitType_MusicDevice,'SBCM',CFSTR("SoundBunker: Session"));registerFactory("SBConnectSendAUFactory",kAudioUnitType_Effect,'SBCS',CFSTR("SoundBunker: Send"));}

 AudioComponentDescription description{kAudioUnitType_Effect,'SBCA','Soun',0,0};auto component=AudioComponentFindNext(nullptr,&description);assert(component&&"Installed SB Audio Unit must be discoverable");AudioUnit unit=nullptr;assert(AudioComponentInstanceNew(component,&unit)==noErr);
 AudioStreamBasicDescription format{48000,kAudioFormatLinearPCM,kAudioFormatFlagsNativeFloatPacked|kAudioFormatFlagIsNonInterleaved,4,1,4,2,32,0};
 assert(AudioUnitSetProperty(unit,kAudioUnitProperty_StreamFormat,kAudioUnitScope_Input,0,&format,sizeof(format))==noErr);assert(AudioUnitSetProperty(unit,kAudioUnitProperty_StreamFormat,kAudioUnitScope_Output,0,&format,sizeof(format))==noErr);
 AURenderCallbackStruct callback{silence,nullptr};assert(AudioUnitSetProperty(unit,kAudioUnitProperty_SetRenderCallback,kAudioUnitScope_Input,0,&callback,sizeof(callback))==noErr);
 assert(AudioUnitSetParameter(unit,0,kAudioUnitScope_Global,0,8,0)==noErr);assert(AudioUnitInitialize(unit)==noErr);std::this_thread::sleep_for(std::chrono::milliseconds(200));
 int socketFd=socket(AF_INET,SOCK_DGRAM,0);assert(socketFd>=0);sockaddr_in destination{};destination.sin_family=AF_INET;destination.sin_addr.s_addr=htonl(INADDR_LOOPBACK);destination.sin_port=htons(49177);
 std::vector<uint8_t> packet(16+1024*8);std::memcpy(packet.data(),"SBCA",4);auto put=[&](size_t at,uint32_t value){for(int i=0;i<4;i++)packet[at+i]=uint8_t(value>>(i*8));};put(4,48000);packet[13]=4;packet[14]=2;
 for(int frame=0;frame<1024;frame++){float left=.25f,right=-.5f;uint32_t l,r;std::memcpy(&l,&left,4);std::memcpy(&r,&right,4);put(16+frame*8,l);put(20+frame*8,r);}
 assert(sendto(socketFd,packet.data(),packet.size(),0,reinterpret_cast<sockaddr*>(&destination),sizeof(destination))==static_cast<ssize_t>(packet.size()));std::this_thread::sleep_for(std::chrono::milliseconds(100));
 struct StereoBuffers{UInt32 count;AudioBuffer buffers[2];} buffers{2,{{1,512*4,nullptr},{1,512*4,nullptr}}};float left[512]{},right[512]{};buffers.buffers[0].mData=left;buffers.buffers[1].mData=right;AudioTimeStamp stamp{};stamp.mFlags=kAudioTimeStampSampleTimeValid;AudioUnitRenderActionFlags flags=0;
 assert(AudioUnitRender(unit,&flags,&stamp,0,512,reinterpret_cast<AudioBufferList*>(&buffers))==noErr);assert(std::abs(left[200]-.25f)<.0001f);assert(std::abs(right[200]+.5f)<.0001f);assert(!(flags&kAudioUnitRenderAction_OutputIsSilence));
 close(socketFd);AudioUnitUninitialize(unit);AudioComponentInstanceDispose(unit);
 AudioComponentDescription multiDescription{kAudioUnitType_MusicDevice,'SBCM','Soun',0,0};auto multiComponent=AudioComponentFindNext(nullptr,&multiDescription);assert(multiComponent);AudioUnit multi=nullptr;assert(AudioComponentInstanceNew(multiComponent,&multi)==noErr);for(UInt32 bus=0;bus<8;bus++)assert(AudioUnitSetProperty(multi,kAudioUnitProperty_StreamFormat,kAudioUnitScope_Output,bus,&format,sizeof(format))==noErr);UInt32 busCount=0,size=sizeof(busCount);assert(AudioUnitGetProperty(multi,kAudioUnitProperty_ElementCount,kAudioUnitScope_Output,0,&busCount,&size)==noErr);assert(busCount==8);assert(AudioUnitInitialize(multi)==noErr);std::this_thread::sleep_for(std::chrono::milliseconds(200));socketFd=socket(AF_INET,SOCK_DGRAM,0);assert(sendto(socketFd,packet.data(),packet.size(),0,reinterpret_cast<sockaddr*>(&destination),sizeof(destination))==static_cast<ssize_t>(packet.size()));std::this_thread::sleep_for(std::chrono::milliseconds(100));std::fill(std::begin(left),std::end(left),0);std::fill(std::begin(right),std::end(right),0);flags=0;assert(AudioUnitRender(multi,&flags,&stamp,7,512,reinterpret_cast<AudioBufferList*>(&buffers))==noErr);assert(std::abs(left[200]-.25f)<.0001f);assert(std::abs(right[200]+.5f)<.0001f);close(socketFd);AudioUnitUninitialize(multi);AudioComponentInstanceDispose(multi);if(bundle)CFRelease(bundle);
std::cout<<"Logic Audio Unit received the selected stereo localhost channel and rendered actual PCM\n";
}
