#ifdef NDEBUG
#undef NDEBUG
#endif
#include "core.hpp"
#include <cassert>
#include <vector>
#include <iostream>
void put32(std::vector<uint8_t>& p,size_t at,uint32_t n){for(int i=0;i<4;i++)p[at+i]=uint8_t(n>>(8*i));}
int main(){sb::Ring<int,8> ring;for(int n=0;n<8;n++)assert(ring.push(n));assert(!ring.push(9));for(int n=0;n<8;n++){int value=-1;assert(ring.pop(value));assert(value==n);}int end;assert(!ring.pop(end));sb::Receiver receiver;const uint8_t note[]={83,66,77,73,0x90,60,100};assert(receiver.accept(note,7));sb::Midi midi;assert(receiver.midi.pop(midi));assert(midi.a==60&&midi.b==100);const uint8_t sysex[]={83,66,77,73,0xf0,1,2};assert(!receiver.accept(sysex,7));std::vector<uint8_t> bytes(16+1024*8);std::memcpy(bytes.data(),"SBCA",4);put32(bytes,4,48000);bytes[12]=0;bytes[13]=4;bytes[14]=2;for(size_t n=0;n<1024;n++){float l=.25f,r=-.25f;uint32_t a,b;std::memcpy(&a,&l,4);std::memcpy(&b,&r,4);put32(bytes,16+n*8,a);put32(bytes,20+n*8,b);}assert(receiver.accept(bytes.data(),bytes.size()));assert(receiver.audio.available()==1024);sb::Resampler resampler;const auto first=resampler.sample(receiver,48000);assert(std::abs(first.l-.25f)<.0001f);assert(std::abs(first.r+.25f)<.0001f);bytes[14]=1;assert(!receiver.accept(bytes.data(),bytes.size()));std::cout<<"Bridge packet validation, MIDI bounds, ring buffer and sample-rate conversion passed\n";}
