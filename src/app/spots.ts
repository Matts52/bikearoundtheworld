// Names over the city from above, for packs that bring no list of their own. Written by hand from the map: longitude, latitude, rank (1 is seen from highest) and the way to face on landing in degrees, 0 east.
export const SPOTS: Record<string, [name: string, lon: number, lat: number, rank: 1 | 2 | 3, look?: number][]> = {
  'new-york': [
    ['Williamsburg', -73.9612, 40.7149, 1, 60], ['East Village', -73.9845, 40.7272, 1, 60], ['Lower East Side', -73.9869, 40.7170, 1, 240], ['SoHo', -74.0006, 40.7238, 1, 240], ['Chinatown', -73.9983, 40.7167, 1, 240], ['Dumbo', -73.9893, 40.7031, 1, 200],
    ['Brooklyn Bridge', -73.9990, 40.7078, 1, 315], ['Manhattan Bridge', -73.9921, 40.7101, 2, 300], ['Williamsburg Bridge', -73.9720, 40.7135, 2, 340], ['Brooklyn Navy Yard', -73.9750, 40.6985, 2, 0], ['Brooklyn Heights', -73.9945, 40.6965, 1, 60],
    ['Tompkins Square', -73.9817, 40.7265, 2, 200], ['Washington Square', -73.9973, 40.7308, 2, 60], ['City Hall', -74.0060, 40.7128, 2, 60], ['Little Italy', -73.9973, 40.7191, 3, 60], ['Nolita', -73.9955, 40.7225, 3, 60], ['Alphabet City', -73.9785, 40.7250, 3, 60], ['Tribeca', -74.0075, 40.7185, 2, 60], ['Greenwich Village', -74.0005, 40.7335, 2, 60], ['Two Bridges', -73.9945, 40.7110, 3, 60], ['Kent Avenue', -73.9666, 40.7151, 3, 55], ['Stuyvesant Town', -73.9778, 40.7315, 2, 60],
  ],
}
