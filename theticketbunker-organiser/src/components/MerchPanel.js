import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {C, F, s} from '../theme.js';
import {Button} from './ui.js';
import {openPage} from '../open.js';
import {SITE} from '../../lib/config.js';

// Event merch is designed on the website's organiser portal. The app points there.
// Selling is not open yet, so the wording stays "coming soon".
export const MERCH_URL = SITE + '/organiser#merch';
export default function MerchPanel() {
  return <View style={m.box}>
    <View style={m.tag}><Text style={m.tagText}>New · Event merch · Coming soon</Text></View>
    <Text style={[s.h2, {textTransform: 'uppercase'}]}>Your event. Your merch.</Text>
    <Text style={s.body}>Put your logo on a T-shirt and a hoodie. We print each order and post it straight to the buyer: no stock, no packing, no minimum order.</Text>
    <Text style={s.muted}>One flat fee per event, €49 / £39. TicketBunker takes 0% of your merch sales. Design your range and have your artwork checked today; selling to your crowd is coming soon.</Text>
    <Button title="Set up your range on theticketbunker.com" kind="secondary" small onPress={() => openPage(MERCH_URL)}/>
  </View>;
}
const m = StyleSheet.create({
  box: {gap: 10, backgroundColor: '#0c1f19', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: C.teal},
  tag: {alignSelf: 'flex-start', backgroundColor: C.teal, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10},
  tagText: {fontFamily: F.bold, color: C.tealInk, fontSize: 11, lineHeight: 15, letterSpacing: 0.6, textTransform: 'uppercase'}
});
