import React, {useEffect, useRef, useState} from 'react';
import {ScrollView, View, Text, TextInput, ImageBackground, Image, StyleSheet, useWindowDimensions, Alert, Pressable, ActivityIndicator} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {C, F, s, WIDE} from '../theme.js';
import {Button, Chip, StatusShade, BrandHeader} from '../components/ui.js';
import EventCard from '../components/EventCard.js';
import {CATEGORY_KEYS, WHEN_OPTIONS, search, mixTypes, cityRow} from '../../lib/listings.js';
import {discoveryCategories, nearestCities, cityBySlug} from '../../lib/site.js';
import {locate} from '../state.js';
import {openPage} from '../open.js';
import HeroFilm from '../components/HeroFilm.js';
import {PLACE_KEY, placeLinks, elsewhere, ownFirst, MERCH_ADVERT} from '../../lib/home-plan.js';

// Photo tiles: curated pictures, so every type looks like a night out, not a grey button.
const TILES = {music: require('../../assets/tiles/music.jpg'), club: require('../../assets/tiles/club.jpg'), comedy: require('../../assets/tiles/comedy.jpg'),
  festival: require('../../assets/tiles/festival.jpg'), shows: require('../../assets/tiles/shows.jpg'), family: require('../../assets/tiles/family.jpg'),
  cinema: require('../../assets/tiles/cinema.jpg'), daysout: require('../../assets/tiles/daysout.jpg')};
// Swipe rows down the page, so the home screen keeps offering something different as you scroll.
const RAILS_A = [['weekend', 'Don\u2019t sit in', 'This weekend.'], ['music', 'Gigs & live music', 'Live music.']];
const RAILS_B = [['club', 'Late ones', 'Club nights.'], ['comedy', 'Laugh it off', 'Comedy.'], ['festival', 'Fields & stages', 'Festivals.']];
const RAILS_C = [['shows', 'Curtain up', 'Theatre & shows.'], ['family', 'All ages', 'Family days out.'], ['daysout', 'Get out there', 'Tours & days out.'], ['cinema', 'Big screen', 'Cinema.']];
export function railItems(items, key, exclude, now = Date.now()) {
  const skip = new Set((exclude || []).slice(0, 5).map(i => i.key));
  const pool = items.filter(i => !skip.has(i.key));
  if (key === 'weekend') {
    const end = now + 4 * 864e5;
    return pool.filter(i => i.startsAt && Date.parse(i.startsAt) >= now && Date.parse(i.startsAt) <= end).slice(0, 12);
  }
  return pool.filter(i => i.category === key).slice(0, 12);
}
function Rail({eyebrow, title, items, onSee, onOpen}) {
  if (!items.length) return null;
  return <View style={h.rail}>
    <View style={[s.pad, h.railHead]}><View style={{flex: 1}}><Text style={s.eyebrow}>{eyebrow}</Text><Text style={s.h2}>{title}</Text></View>
      <Pressable accessibilityRole="button" onPress={onSee} hitSlop={10}><Text style={h.railSee}>See all</Text></Pressable></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={276} contentContainerStyle={h.railRow}>
      {items.map(item => <View key={item.key} style={{width: 262}}><EventCard featured item={item} onPress={() => onOpen(item)}/></View>)}
    </ScrollView>
  </View>;
}

export default function HomeScreen({navigation}) {
  const insets = useSafeAreaInsets(), {width} = useWindowDimensions(), wide = width >= WIDE;
  const [place, setPlace] = useState(''), [when, setWhen] = useState('any'), [category, setCategory] = useState('');
  const [soon, setSoon] = useState(null), [all, setAll] = useState([]), [count, setCount] = useState(0), [finding, setFinding] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false), [featuredAt, setFeaturedAt] = useState(0);
  const featuredRail = useRef(null), cardWidth = Math.min(width - 54, 380), cardStep = cardWidth + 14;
  const featured = soon?.slice(0, 5) || [];
  // The visitor's own place: saved on this phone, else found once from the phone's location.
  const [mine, setMine] = useState(null);
  const [placeCheck, setPlaceCheck] = useState(0);
  useEffect(() => navigation.addListener('focus', () => setPlaceCheck(n => n + 1)), [navigation]);
  useEffect(() => {
    let active = true;
    (async () => {
      const saved = cityBySlug(await AsyncStorage.getItem(PLACE_KEY).catch(() => null));
      if (saved) { if (active) setMine(cityRow(saved)); return; }
      try { const [best] = nearestCities(await locate(), 1); const row = cityRow(cityBySlug(best?.slug));
        if (row && active) { setMine(row); AsyncStorage.setItem(PLACE_KEY, row.slug).catch(() => {}); } } catch {}
    })();
    return () => {active = false;};
  }, [placeCheck]);
  const openLink = link => link.city ? navigation.navigate('City', link.city) : openPage(link.url);

  useEffect(() => {
    let active = true;
    search({}).then(r => { if (active) {setAll(r.items); setSoon(ownFirst(mixTypes(r.items)).slice(0, wide ? 12 : 8)); setCount(r.total);} }).catch(() => active && setSoon([]));
    return () => {active = false;};
  }, [wide]);
  useEffect(() => {setFeaturedAt(0); featuredRail.current?.scrollTo({x: 0, animated: false});}, [cardWidth]);

  const go = () => navigation.navigate('Results', {city: place.trim(), when, category});
  async function nearMe() {
    setFinding(true);
    try { const [best] = nearestCities(await locate(), 1); navigation.navigate('City', cityRow(cityBySlug(best.slug))); }
    catch (e) { Alert.alert('Near me', e.message); }
    finally { setFinding(false); }
  }

  return <View style={s.screen}><ScrollView style={s.screen} contentContainerStyle={{paddingBottom: 40}} keyboardShouldPersistTaps="handled">
    <ImageBackground source={require('../../assets/club.jpg')} style={[h.hero, {paddingTop: insets.top + 16}]} imageStyle={{opacity: 0.42}}>
      <HeroFilm/>
      <View pointerEvents="none" style={h.heroShade}/>
      <View style={[h.heroInner, wide && {maxWidth: 1140}]}>
        <View style={h.brandRow}><BrandHeader style={h.brand}/><Text style={h.coverage}>UK & Europe</Text></View>
        <View style={h.liveRow}><View style={h.liveDot}/><Text style={h.liveText}>{count ? count.toLocaleString('en-GB') + ' events on sale' : 'Tickets on sale now'}</Text></View>
        <Text style={[s.h1, h.title, {fontSize: Math.min(86, Math.max(60, width * 0.18)), lineHeight: Math.min(82, Math.max(58, width * 0.174))}]}>Book it.{'\n'}<Text style={{color: C.teal}}>Head out.</Text></Text>
        <View style={h.titleRule}/>
        <Text style={h.tagline}>Lock in your next great memory.</Text>
      </View>
    </ImageBackground>

    <View style={h.placeBar}>
      <Text style={h.placeText} numberOfLines={1}>📍 {mine ? mine.name : 'Your place'}</Text>
      <Pressable accessibilityRole="button" hitSlop={10} onPress={() => navigation.navigate('Tabs', {screen: 'Places'})}><Text style={h.placeChange}>{mine ? 'Change' : 'Choose your place'}</Text></Pressable>
    </View>
    {mine ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={h.placeRow}>
      {placeLinks(mine).map(link => <Pressable key={link.key} accessibilityRole="button" accessibilityLabel={`${link.label}: ${link.note}`} onPress={() => openLink(link)}
        style={({pressed}) => [h.placeTile, pressed && {transform: [{scale: 0.97}]}]}>
        <Text style={h.placeTileTitle}>{link.label}</Text><Text style={h.placeTileNote} numberOfLines={2}>{link.note}</Text>
      </Pressable>)}
    </ScrollView> : null}

    {soon === null || featured.length > 0 ? <View style={h.featureSection}>
      <View style={h.featureHeading}><Text style={[s.eyebrow, {color: C.pink}]}>Hot right now</Text>{featured.length > 0 ? <Text style={h.featureCount}>{featuredAt + 1} / {featured.length}</Text> : null}</View>
      {soon === null ? <View style={[h.loadingTicket, {width: cardWidth}]}><ActivityIndicator color={C.teal}/><Text style={s.muted}>Loading tickets…</Text></View> : <>
        <ScrollView ref={featuredRail} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={cardStep} snapToAlignment="start"
          contentContainerStyle={h.featureRail} accessibilityLabel="Featured tickets. Swipe to browse."
          onMomentumScrollEnd={event => setFeaturedAt(Math.max(0, Math.min(featured.length - 1, Math.round(event.nativeEvent.contentOffset.x / cardStep))))}>
          {featured.map(item => <View key={item.key} style={{width: cardWidth}}><EventCard featured item={item} onPress={() => navigation.navigate('Event', {item})}/></View>)}
        </ScrollView>
        <View style={h.featurePagination} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{featured.map((item, n) => <View key={item.key} style={[h.pageDot, n === featuredAt && h.pageDotActive]}/>)}</View>
      </>}
    </View> : null}

    <View style={[s.pad, h.searchSection]}>
      <View style={h.searchPanel}>
        <Text style={h.searchTitle}>Find your next plan.</Text>
        <Text style={h.inputLabel}>Where are you heading?</Text>
        <TextInput style={s.input} placeholder="Town, city or region" placeholderTextColor={C.muted} value={place} onChangeText={setPlace}
          returnKeyType="search" onSubmitEditing={go} autoCorrect={false} accessibilityLabel="Where"/>
        <Pressable accessibilityRole="button" accessibilityLabel="Dates and categories" accessibilityState={{expanded: filtersOpen}} onPress={() => setFiltersOpen(open => !open)} style={h.filterToggle}>
          <View style={h.filterSummary}><Text style={h.filterLabel}>Date & type</Text><Text style={s.muted}>{WHEN_OPTIONS.find(([k]) => k === when)?.[1] || 'Any date'} · {category ? discoveryCategories[category] : 'Everything'}</Text></View><Text style={h.filterAction}>{filtersOpen ? 'Done' : 'Edit'}</Text>
        </Pressable>
        {filtersOpen ? <View style={h.filters}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={h.chips}>
            {WHEN_OPTIONS.map(([k, label]) => <Chip key={k} label={label} active={when === k} onPress={() => setWhen(k)}/>)}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={h.chips}>
            <Chip label="Everything" active={!category} onPress={() => setCategory('')}/>
            {CATEGORY_KEYS.map(k => <Chip key={k} label={discoveryCategories[k]} active={category === k} onPress={() => setCategory(k)}/>)}
          </ScrollView>
        </View> : null}
        <View style={h.actions}>
          <Button title="Near me" kind="secondary" onPress={nearMe} busy={finding} style={{flex: 1, paddingHorizontal: 10}}/>
          <Button title="Find tickets" onPress={go} style={{flex: 1.25, paddingHorizontal: 10}}/>
        </View>
      </View>
    </View>


    {RAILS_A.map(([k, eyebrow, title]) => <Rail key={k} eyebrow={eyebrow} title={title} items={railItems(all, k, soon)} onSee={() => navigation.navigate('Results', {category: k === 'weekend' ? '' : k, when: k === 'weekend' ? 'weekend' : 'any'})} onOpen={item => navigation.navigate('Event', {item})}/>)}

    <View style={[s.pad, h.section]}>
      <Text style={s.eyebrow}>Find your thing</Text>
      <Text style={s.h2}>Pick your next plan.</Text>
      <View style={h.grid}>
        {CATEGORY_KEYS.map(k => <Pressable key={k} accessibilityRole="button" accessibilityLabel={discoveryCategories[k]} onPress={() => navigation.navigate('Results', {category: k})}
          style={({pressed}) => [h.tile, {width: wide ? '23.5%' : '48%'}, pressed && {transform: [{scale: 0.98}]}]}>
          <ImageBackground source={TILES[k]} style={h.tileImg} imageStyle={{borderRadius: 20}}>
            <View style={h.tileShade}/><View style={h.tileBar}/>
            <Text style={h.tileText} numberOfLines={2}>{discoveryCategories[k]}</Text>
          </ImageBackground>
        </Pressable>)}
      </View>
    </View>


    {RAILS_B.map(([k, eyebrow, title]) => <Rail key={k} eyebrow={eyebrow} title={title} items={railItems(all, k, soon)} onSee={() => navigation.navigate('Results', {category: k === 'weekend' ? '' : k, when: k === 'weekend' ? 'weekend' : 'any'})} onOpen={item => navigation.navigate('Event', {item})}/>)}

    <View style={h.section}>
      <View style={s.pad}><Text style={s.eyebrow}>Going somewhere else?</Text><Text style={s.h2}>Let us help you plan it.</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={232} contentContainerStyle={h.railRow}>
        {elsewhere(mine?.slug).map(c => <Pressable key={c.slug} accessibilityRole="button" accessibilityLabel={`What's on in ${c.name}`} onPress={() => navigation.navigate('City', cityRow(cityBySlug(c.slug)))}
          style={({pressed}) => [h.cityCard, pressed && {transform: [{scale: 0.98}]}]}>
          <ImageBackground source={{uri: c.image}} style={h.cityImg} imageStyle={{borderRadius: 18}}>
            <View style={h.cityShade}/><Text style={h.cityName}>{c.name}</Text><Text style={h.cityPitch} numberOfLines={2}>{c.pitch.charAt(0).toUpperCase() + c.pitch.slice(1)}</Text>
          </ImageBackground>
        </Pressable>)}
      </ScrollView>
      <View style={s.pad}><Chip label="All 153 places" onPress={() => navigation.navigate('Tabs', {screen: 'Places'})}/></View>
    </View>

    <Pressable accessibilityRole="button" accessibilityLabel={`${MERCH_ADVERT.title} ${MERCH_ADVERT.cta}`} onPress={() => openPage(MERCH_ADVERT.url)} style={[h.merch, wide && {maxWidth: 1140, alignSelf: 'center', width: '100%'}]}>
      <Image source={{uri: MERCH_ADVERT.image}} style={h.merchImg}/><View style={h.merchShade}/>
      <Text style={h.merchBy}>TicketBunker · for organisers</Text>
      <Text style={h.merchTag}>{MERCH_ADVERT.tag}</Text>
      <Text style={h.merchTitle}>{MERCH_ADVERT.title}</Text>
      <Text style={h.merchText}>{MERCH_ADVERT.text}</Text>
      <Text style={h.merchCta}>{MERCH_ADVERT.cta} →</Text>
    </Pressable>


    {RAILS_C.map(([k, eyebrow, title]) => <Rail key={k} eyebrow={eyebrow} title={title} items={railItems(all, k, soon)} onSee={() => navigation.navigate('Results', {category: k === 'weekend' ? '' : k, when: k === 'weekend' ? 'weekend' : 'any'})} onOpen={item => navigation.navigate('Event', {item})}/>)}

    <View style={[s.pad, h.section]}>
      <Text style={s.eyebrow}>Coming up</Text>
      <Text style={[s.h2, {marginBottom: 12}]}>On soon. Mixed picks.</Text>
      {soon === null ? <Text style={s.muted}>Loading what’s on…</Text> : soon.length === 0 ? <Text style={s.muted}>Could not load listings. Check your connection.</Text> :
        <View style={[h.list, wide && h.listWide]}>
          {soon.map(item => <View key={item.key} style={wide ? {width: '49%'} : null}><EventCard item={item} onPress={() => navigation.navigate('Event', {item})}/></View>)}
        </View>}
      <Button title="See everything on" kind="ghost" onPress={() => navigation.navigate('Results', {})} style={{marginTop: 14}}/>
    </View>
  </ScrollView><StatusShade/></View>;
}
const h = StyleSheet.create({
  rail: {marginTop: 34},
  railHead: {flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 12},
  railSee: {fontFamily: F.bold, color: C.teal, fontSize: 15, paddingBottom: 6},
  railRow: {paddingHorizontal: 18, gap: 14, paddingBottom: 6},
  hero: {backgroundColor: C.bg, paddingHorizontal: 20, paddingBottom: 30, overflow: 'hidden'},
  heroInner: {width: '100%', alignSelf: 'center'},
  brandRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 26},
  brand: {width: 202, height: 34, marginBottom: 0},
  coverage: {fontFamily: F.medium, fontSize: 12, color: C.muted, flexShrink: 1, textAlign: 'right'},
  liveRow: {flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12},
  liveDot: {width: 6, height: 6, borderRadius: 3, backgroundColor: C.teal},
  liveText: {fontFamily: F.medium, fontSize: 13, lineHeight: 18, color: '#d6dbe1'},
  title: {textTransform: 'uppercase', letterSpacing: -0.5},
  titleRule: {width: 76, height: 3, borderRadius: 2, backgroundColor: C.teal, marginTop: 16, marginBottom: 14},
  tagline: {fontFamily: F.medium, color: C.text, fontSize: 17, lineHeight: 24},
  featureSection: {paddingTop: 6, paddingBottom: 4},
  featureHeading: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14},
  featureCount: {fontFamily: F.medium, fontSize: 13, color: C.muted},
  featureRail: {paddingHorizontal: 20, paddingBottom: 12, gap: 14},
  featurePagination: {flexDirection: 'row', gap: 6, justifyContent: 'center', paddingVertical: 8},
  pageDot: {height: 4, width: 6, borderRadius: 2, backgroundColor: '#3c3c48'},
  pageDotActive: {width: 22, backgroundColor: C.teal},
  loadingTicket: {minHeight: 260, marginLeft: 20, borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', gap: 14},
  searchSection: {marginTop: 22},
  searchPanel: {padding: 18, borderRadius: 24, backgroundColor: C.card, borderWidth: 1, borderColor: '#00e0a640', gap: 10, shadowColor: C.teal, shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: {width: 0, height: 10}, elevation: 8},
  searchTitle: {fontFamily: F.display, color: C.text, fontSize: 30, lineHeight: 32, marginBottom: 6, textTransform: 'uppercase'},
  inputLabel: {fontFamily: F.semibold, color: '#d6dbe1', fontSize: 14, lineHeight: 20},
  filterToggle: {minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 10},
  filterSummary: {flex: 1, gap: 2},
  filterLabel: {fontFamily: F.semibold, color: C.text, fontSize: 14, lineHeight: 20},
  filterAction: {fontFamily: F.bold, fontSize: 14, color: C.teal},
  filters: {gap: 10, paddingBottom: 8},
  chips: {gap: 8},
  actions: {flexDirection: 'row', gap: 10, marginTop: 4},
  section: {marginTop: 34, gap: 10},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between'},
  tile: {height: 132, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: '#ffffff1f', backgroundColor: C.card, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: {width: 0, height: 8}, elevation: 6},
  tileImg: {flex: 1, justifyContent: 'flex-end', padding: 14},
  tileShade: {...StyleSheet.absoluteFillObject, backgroundColor: '#07070b', opacity: 0.48},
  tileBar: {width: 28, height: 3, borderRadius: 2, backgroundColor: C.teal, marginBottom: 8},
  tileText: {fontFamily: F.display, fontSize: 24, lineHeight: 24, color: C.text, textTransform: 'uppercase'},
  heroShade: {...StyleSheet.absoluteFillObject, backgroundColor: '#07070b', opacity: 0.55},
  wrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  placeBar: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 14},
  placeText: {flex: 1, fontFamily: F.bold, color: C.text, fontSize: 16},
  placeChange: {fontFamily: F.bold, color: C.teal, fontSize: 15},
  placeRow: {paddingHorizontal: 18, paddingTop: 12, paddingBottom: 6, gap: 10},
  placeTile: {width: 150, minHeight: 92, padding: 14, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: '#00e0a655', justifyContent: 'space-between'},
  placeTileTitle: {fontFamily: F.display, color: C.text, fontSize: 24, lineHeight: 24, textTransform: 'uppercase'},
  placeTileNote: {fontFamily: F.medium, color: C.muted, fontSize: 12, lineHeight: 16},
  cityCard: {width: 218, height: 210, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#ffffff1f', backgroundColor: C.card},
  cityImg: {flex: 1, justifyContent: 'flex-end', padding: 14},
  cityShade: {...StyleSheet.absoluteFillObject, backgroundColor: '#07070b', opacity: 0.45},
  cityName: {fontFamily: F.display, color: C.text, fontSize: 32, lineHeight: 32, textTransform: 'uppercase'},
  cityPitch: {fontFamily: F.medium, color: '#dfe5e8', fontSize: 12, lineHeight: 16, marginTop: 4},
  merch: {marginTop: 30, marginHorizontal: 18, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: '#1f3a31', padding: 20, gap: 8, backgroundColor: C.bg},
  merchImg: {...StyleSheet.absoluteFillObject, opacity: 0.4},
  merchShade: {...StyleSheet.absoluteFillObject, backgroundColor: '#07070b', opacity: 0.45},
  merchBy: {alignSelf: 'flex-start', backgroundColor: C.teal, color: C.tealInk, fontFamily: F.bold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, overflow: 'hidden'},
  merchTag: {fontFamily: F.bold, color: C.teal, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase'},
  merchTitle: {fontFamily: F.display, color: C.text, fontSize: 40, lineHeight: 38, textTransform: 'uppercase'},
  merchText: {fontFamily: F.medium, color: '#dfe5e8', fontSize: 14, lineHeight: 20},
  merchCta: {fontFamily: F.bold, color: C.teal, fontSize: 15, marginTop: 4},
  list: {gap: 12},
  listWide: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12}
});
