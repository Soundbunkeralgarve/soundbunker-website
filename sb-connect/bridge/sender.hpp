#pragma once
#include "core.hpp"
namespace sb {
inline void put16(uint8_t* p,uint16_t n){p[0]=uint8_t(n);p[1]=uint8_t(n>>8);}
inline void put32(uint8_t* p,uint32_t n){for(int i=0;i<4;i++)p[i]=uint8_t(n>>(8*i));}
inline void putFloat(uint8_t* p,float value){uint32_t bits;std::memcpy(&bits,&value,4);put32(p,bits);}
inline void putDouble(uint8_t* p,double value){uint64_t bits;std::memcpy(&bits,&value,8);for(int i=0;i<8;i++)p[i]=uint8_t(bits>>(8*i));}
struct CueSample{float l=0,r=0;double position=0,tempo=120;uint32_t flags=0;};
class Sender{
 Ring<CueSample,32768> samples;std::atomic<bool> running{false};std::atomic<uint32_t> rate{48000};std::thread thread;
 void run(){
#if defined(_WIN32)
  WSADATA data;if(WSAStartup(MAKEWORD(2,2),&data))return;SOCKET sock=socket(AF_INET,SOCK_DGRAM,IPPROTO_UDP);if(sock==INVALID_SOCKET){WSACleanup();return;}
#else
  int sock=socket(AF_INET,SOCK_DGRAM,0);if(sock<0)return;
#endif
  sockaddr_in target{};target.sin_family=AF_INET;target.sin_addr.s_addr=htonl(INADDR_LOOPBACK);target.sin_port=htons(49180);uint32_t seq=0;std::array<uint8_t,40+512*8> packet{};std::memcpy(packet.data(),"SBCS",4);put16(packet.data()+12,512);put16(packet.data()+14,2);
  while(running.load()){if(samples.available()<512){std::this_thread::sleep_for(std::chrono::milliseconds(2));continue;}CueSample value;for(int n=0;n<512;n++){if(!samples.pop(value))value={};if(n==0){putDouble(packet.data()+16,value.position);put32(packet.data()+24,value.flags);putDouble(packet.data()+28,value.tempo);}putFloat(packet.data()+40+n*8,value.l);putFloat(packet.data()+44+n*8,value.r);}put32(packet.data()+4,rate.load());put32(packet.data()+8,seq++);sendto(sock,reinterpret_cast<const char*>(packet.data()),static_cast<int>(packet.size()),0,reinterpret_cast<sockaddr*>(&target),sizeof(target));}
#if defined(_WIN32)
  closesocket(sock);WSACleanup();
#else
  close(sock);
#endif
 }
public:
 ~Sender(){stop();}
 void start(uint32_t sampleRate){rate.store(sampleRate);if(running.exchange(true))return;thread=std::thread([this]{run();});}
 void stop(){running.store(false);if(thread.joinable())thread.join();samples.clear();}
 bool push(float l,float r,double position,uint32_t flags,double tempo){return samples.push({std::isfinite(l)?std::clamp(l,-4.f,4.f):0.f,std::isfinite(r)?std::clamp(r,-4.f,4.f):0.f,position,tempo,flags});}
};
}
