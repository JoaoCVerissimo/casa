import { describe, expect, it } from 'vitest';
import { named } from './film';

describe('the name of a film', () => {
  it.each([
    ['Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', 'Rick Astley', 'Never Gonna Give You Up', 'Rick Astley'],
    ['PSY - GANGNAM STYLE(강남스타일) M/V', 'officialpsy', 'GANGNAM STYLE(강남스타일)', 'PSY'],
    ['Queen – Bohemian Rhapsody (Official Video Remastered)', 'Queen Official', 'Bohemian Rhapsody', 'Queen'],
    ['Luis Fonsi - Despacito ft. Daddy Yankee', 'LuisFonsiVEVO', 'Despacito ft. Daddy Yankee', 'Luis Fonsi'],
    ["Guns N' Roses - Sweet Child O' Mine (Official Music Video)", 'GunsNRosesVEVO', "Sweet Child O' Mine", "Guns N' Roses"],
    ['Erik Satie - Gymnopédie No.1', 'somebody', 'Gymnopédie No.1', 'Erik Satie'],
    ['Heroes (2017 Remaster)', 'David Bowie - Topic', 'Heroes', 'David Bowie'],
    ['Daft Punk - Get Lucky [Official Audio] ft. Pharrell Williams', 'DaftPunkVEVO', 'Get Lucky ft. Pharrell Williams', 'Daft Punk'],
    ['Never Gonna Give You Up - Rick Astley', 'Rick Astley', 'Never Gonna Give You Up', 'Rick Astley'],
    ['Something (In the Way)', 'Somebody', 'Something (In the Way)', 'Somebody'],
    ['Nina Simone: Feeling Good', 'somebody', 'Feeling Good', 'Nina Simone'],
    ['Pink Floyd - Echoes | Live at Pompeii', 'Pink Floyd', 'Echoes | Live at Pompeii', 'Pink Floyd'],
    ['YouTube Developers Live: Embedded Web Player Customization', 'Google for Developers', 'Embedded Web Player Customization', 'YouTube Developers Live'],
    ['A name without anything else', '', 'A name without anything else', ''],
    ['(Official Video)', 'Somebody', '(Official Video)', 'Somebody'],
    ['The Beatles - "Here Comes the Sun"', 'x', 'Here Comes the Sun', 'The Beatles'],
    ['Low-fi beats to relax to', 'Somebody', 'Low-fi beats to relax to', 'Somebody'],
  ])('%s', (film, channel, title, artist) => {
    expect(named(film, channel)).toEqual({ title, artist });
  });
});
