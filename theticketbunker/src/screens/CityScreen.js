import React, {useEffect, useState} from 'react';
import {View, Text} from 'react-native';
import {s} from '../theme.js';
import {Loading, Empty, Button} from '../components/ui.js';
import SplitList from '../components/SplitList.js';
import {useSearch, Filters} from './ResultsScreen.js';
import {countryName} from '../../lib/listings.js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {PLACE_KEY} from '../../lib/home-plan.js';

// One of the site's 153 city pages: that place preset, with what is on there.
export default function CityScreen({route, navigation}) {
  const city = route.params;
  const [when, setWhen] = useState('any'), [category, setCategory] = useState('');
  const [mine, setMine] = useState(false);
  useEffect(() => { AsyncStorage.getItem(PLACE_KEY).then(v => setMine(v === city.slug)).catch(() => {}); }, [city.slug]);
  const makeMine = () => AsyncStorage.setItem(PLACE_KEY, city.slug).then(() => setMine(true)).catch(() => {});
  const result = useSearch({city: city.query, country: city.country, category, when});
  useEffect(() => { navigation.setOptions({title: city.name}); }, [city.slug]);
  const header = <View>
    <Text style={s.eyebrow}>{countryName(city.country)}</Text>
    <Text style={[s.h1, {fontSize: 38, lineHeight: 40, textTransform: 'uppercase', marginTop: 4}]}>What’s on in {city.name}</Text>
    <Text style={[s.muted, {marginVertical: 10}]}>{city.pitch.charAt(0).toUpperCase() + city.pitch.slice(1)}.</Text>
    <Button title={`Get around ${city.name}`} icon="🚇" kind="secondary" small style={{marginBottom: 12}} onPress={() => navigation.navigate('Tabs', {screen: 'GetAround', params: {slug: city.slug}})}/>
    {mine ? <Text style={[s.muted, {marginBottom: 12}]}>📍 This is your place: the home screen opens on it.</Text> : <Button title="Make this my place" icon="📍" kind="ghost" small style={{marginBottom: 12}} onPress={makeMine}/>}
    <Filters {...{when, setWhen, category, setCategory}}/>
    {!result.loading ? <Text style={[s.muted, {marginBottom: 4}]}>{result.items.length} found · soonest first</Text> : null}
  </View>;
  if (result.error) return <View style={s.screen}><Empty title="Could not load events" text={result.error}/></View>;
  if (result.loading) return <View style={s.screen}><View style={{padding: 16}}>{header}</View><Loading label={`Finding events in ${city.name}…`}/></View>;
  return <View style={s.screen}><SplitList items={result.items} header={header} navigation={navigation}
    empty={<Empty title={`Nothing listed in ${city.name} for that choice`} text="Try Any date or Everything. Tours and days out are added as partners approve us."/>}/></View>;
}
