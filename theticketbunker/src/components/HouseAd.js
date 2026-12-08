import React from 'react';
import {Pressable, Text, View, StyleSheet} from 'react-native';
import {Image} from 'expo-image';
import {C, F} from '../theme.js';
import {houseAdLink, houseAdImage} from '../../lib/houseAds.js';
import {openPage} from '../open.js';

// Our own advert for organisers. It sits between listings as its own card and opens the
// organisers' page on theticketbunker.com.
export default function HouseAd({ad, tall = false}) {
  return <Pressable accessibilityRole="link" accessibilityLabel={`TicketBunker for organisers. ${ad.title} ${ad.text}`} onPress={() => openPage(houseAdLink(ad))}
    style={({pressed}) => [a.card, tall && a.tall, pressed && {opacity: 0.85}]}>
    <Image source={houseAdImage(ad)} style={tall ? a.tallImg : a.img} contentFit="cover" contentPosition="top" transition={150}/>
    <View style={a.body}>
      <View style={a.by}><Text style={a.byText}>TicketBunker · for organisers</Text></View>
      <Text style={a.tag} numberOfLines={1}>{ad.tag}</Text>
      <Text style={a.title}>{ad.title}</Text>
      <Text style={a.text}>{ad.text}</Text>
      <Text style={a.cta}>{ad.cta} →</Text>
    </View>
  </Pressable>;
}
const a = StyleSheet.create({
  card: {flexDirection: 'row', backgroundColor: '#0c1f19', borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.teal, minHeight: 138},
  tall: {flexDirection: 'column'},
  img: {width: 112, backgroundColor: C.cardHi},
  tallImg: {width: '100%', aspectRatio: 2, backgroundColor: C.cardHi},
  body: {flex: 1, padding: 14, gap: 5},
  by: {alignSelf: 'flex-start', backgroundColor: C.teal, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 9, marginBottom: 2},
  byText: {fontFamily: F.bold, color: C.tealInk, fontSize: 10, lineHeight: 14, letterSpacing: 0.6, textTransform: 'uppercase'},
  tag: {fontFamily: F.bold, color: C.teal, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.6},
  title: {fontFamily: F.display, color: C.text, fontSize: 28, lineHeight: 28, textTransform: 'uppercase'},
  text: {fontFamily: F.body, color: C.muted, fontSize: 14, lineHeight: 20},
  cta: {fontFamily: F.bold, color: C.teal, fontSize: 15, marginTop: 4}
});
