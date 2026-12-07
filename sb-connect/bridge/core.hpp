#pragma once
#include <array>
#include <atomic>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <thread>
#include <chrono>
#if defined(_WIN32)
#include <winsock2.h>
#include <ws2tcpip.h>
#else
#include <sys/socket.h>
#include <arpa/inet.h>
#include <unistd.h>
#endif
namespace sb {
inline uint16_t u16(const uint8_t* p){return uint16_t(p[0])|(uint16_t(p[1])<<8);}
inline uint32_t u32(const uint8_t* p){return uint32_t(p[0])|(uint32_t(p[1])<<8)|(uint32_t(p[2])<<16)|(uint32_t(p[3])<<24);}
struct Stereo{float l=0,r=0;};
template<typename T,size_t N> class Ring{
 static_assert((N&(N-1))==0,"power of two required");
 std::array<T,N> data{};std::atomic<size_t> write{0},read{0};
public:
 bool push(const T& value){const auto w=write.load(std::memory_order_relaxed),r=read.load(std::memory_order_acquire);if(w-r>=N)return false;data[w&(N-1)]=value;write.store(w+1,std::memory_order_release);return true;}
 bool pop(T& value){const auto r=read.load(std::memory_order_relaxed);if(r==write.load(std::memory_order_acquire))return false;value=data[r&(N-1)];read.store(r+1,std::memory_order_release);return true;}
 size_t available()const{return write.load(std::memory_order_acquire)-read.load(std::memory_order_acquire);}
 void clear(){read.store(write.load(std::memory_order_acquire),std::memory_order_release);}
};
struct Midi{uint8_t status=0,a=0,b=0;};
class Receiver{
 std::atomic<bool> running{false};std::atomic<int> wantedPort{49170};std::thread thread;
 void run(){
#if defined(_WIN32)
  WSADATA data;if(WSAStartup(MAKEWORD(2,2),&data))return;
#endif
  while(running.load()){
   const int port=wantedPort.load();
#if defined(_WIN32)
   SOCKET sock=socket(AF_INET,SOCK_DGRAM,IPPROTO_UDP);if(sock==INVALID_SOCKET)break;DWORD timeout=100;setsockopt(sock,SOL_SOCKET,SO_RCVTIMEO,reinterpret_cast<const char*>(&timeout),sizeof(timeout));
#else
   int sock=socket(AF_INET,SOCK_DGRAM,0);if(sock<0)break;timeval timeout{0,100000};setsockopt(sock,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof(timeout));
#endif
   sockaddr_in addr{};addr.sin_family=AF_INET;addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK);addr.sin_port=htons(static_cast<uint16_t>(port));
   if(bind(sock,reinterpret_cast<sockaddr*>(&addr),sizeof(addr))==0){boundPort.store(port);std::array<uint8_t,16400> bytes{};while(running.load()&&wantedPort.load()==port){const auto n=recv(sock,reinterpret_cast<char*>(bytes.data()),static_cast<int>(bytes.size()),0);if(n>0)accept(bytes.data(),static_cast<size_t>(n));}}
   boundPort.store(0);
#if defined(_WIN32)
   closesocket(sock);
#else
   close(sock);
#endif
   if(running.load())std::this_thread::sleep_for(std::chrono::milliseconds(30));
  }
#if defined(_WIN32)
  WSACleanup();
#endif
 }
public:
 Ring<Stereo,65536> audio;Ring<Midi,4096> midi;std::atomic<uint32_t> rate{48000};std::atomic<int> boundPort{0};
 ~Receiver(){stop();}
 void start(int port){wantedPort.store(port);if(running.exchange(true))return;thread=std::thread([this]{run();});}
 void select(int port){wantedPort.store(port);}
 void stop(){running.store(false);if(thread.joinable())thread.join();}
 bool accept(const uint8_t* data,size_t n){
  if(n>=16&&std::memcmp(data,"SBCA",4)==0){const auto frames=u16(data+12),channels=u16(data+14);const auto sr=u32(data+4);if(channels!=2||frames<1||frames>1024||sr<8000||sr>192000||n!=16+size_t(frames)*8)return false;rate.store(sr);for(size_t f=0;f<frames;f++){Stereo sample;uint32_t l=u32(data+16+f*8),r=u32(data+20+f*8);std::memcpy(&sample.l,&l,4);std::memcpy(&sample.r,&r,4);if(!std::isfinite(sample.l)||!std::isfinite(sample.r))return false;sample.l=std::clamp(sample.l,-4.f,4.f);sample.r=std::clamp(sample.r,-4.f,4.f);audio.push(sample);}return true;}
  if((n==6||n==7)&&std::memcmp(data,"SBMI",4)==0){const uint8_t status=data[4],type=status&0xf0;if(type<0x80||type>0xe0||data[5]>127||(n==7&&data[6]>127)||n!=size_t((type==0xc0||type==0xd0)?6:7))return false;return midi.push({status,data[5],static_cast<uint8_t>(n==7?data[6]:0)});}
  return false;
 }
};
class Resampler{
 Stereo current{},next{};double phase=0;bool ready=false;
public:
 void reset(){phase=0;ready=false;current={};next={};}
 Stereo sample(Receiver& receiver,double hostRate){if(receiver.audio.available()>8192){receiver.audio.clear();reset();return {};}if(!ready){if(receiver.audio.available()<1024)return {};if(!receiver.audio.pop(current)||!receiver.audio.pop(next))return {};phase=0;ready=true;}const double ratio=receiver.rate.load()/hostRate;Stereo value{static_cast<float>(current.l+(next.l-current.l)*phase),static_cast<float>(current.r+(next.r-current.r)*phase)};phase+=ratio;while(phase>=1){phase-=1;current=next;if(!receiver.audio.pop(next)){ready=false;break;}}return value;}
};
}
