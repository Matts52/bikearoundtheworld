// Why a place matters, in our own words, with where the facts come from. Keyed by OpenStreetMap record.
const wiki = (page: string) => `https://en.wikipedia.org/wiki/${page}`
export const STORIES: Record<string, { text: string; source: string }> = {
  n822484002: { text: 'Seven houses built in the 1890s by one developer, Matthew Kavanaugh, who lived in the big one on the corner. The row on many postcards.', source: wiki('Painted_ladies') },
  w1206216224: { text: 'A film palace opened in June 1922, designed by Timothy Pflueger. The marquee came in 1937.', source: wiki('Castro_Theatre') },
  w256442765: { text: 'Finished in 1791, this adobe chapel is the oldest intact building in San Francisco.', source: wiki('Mission_San_Francisco_de_As%C3%ADs') },
  w256442760: { text: 'The large church beside the old chapel, built in 1918 and named a basilica in 1952.', source: wiki('Mission_San_Francisco_de_As%C3%ADs') },
  w35973054: { text: 'Built from 1912 to 1914 for the National Guard, who used it until 1976.', source: wiki('San_Francisco_Armory') },
  w115944818: { text: 'The third San Francisco Mint, opened in 1937. Its coins carry a small S.', source: wiki('San_Francisco_Mint') },
}
/** Parks and others found by name, because their record is an outline that may be redrawn. */
export const STORIES_BY_NAME: Record<string, { text: string; source: string }> = {
  'Buena Vista Park': { text: 'The city\'s oldest official park, set aside in 1867 as Hill Park. The Wiggle goes round this hill.', source: wiki('Buena_Vista_Park') },
  'Alamo Square': { text: 'Named after a lone cottonwood, álamo in Spanish, by a watering hole on the horse trail from Mission Dolores to the Presidio.', source: wiki('Alamo_Square,_San_Francisco') },
  'Corona Heights Park': { text: 'Bare red chert at the top, 520 feet up, and a view over the whole city.', source: wiki('Corona_Heights_Park') },
  'Duboce Park': { text: 'The N Judah streetcar runs along its edge and into the Sunset Tunnel at the far end.', source: wiki('Duboce_Park') },
  'Randall Museum': { text: 'The city\'s museum of science, nature and the arts, with live animals.', source: wiki('Randall_Museum') },
  'Clarion Alley': { text: 'Neighbours began painting murals along this alley in 1992, and new ones still go up.', source: wiki('Clarion_Alley') },
  'Pink Triangle Memorial': { text: 'Fifteen granite columns for the gay, bisexual and transgender people killed by the Nazis.', source: wiki('Pink_Triangle_Park') },
  'Triumph of Light': { text: 'Only the base is left of a statue Adolph Sutro gave, on a hill once taken for the middle of the city.', source: wiki('Mount_Olympus_(San_Francisco)') },
  'Transamerica Pyramid': { text: 'Finished in 1972, and the tallest building in the city until Salesforce Tower passed it in 2017. Its company has long since moved out.', source: wiki('Transamerica_Pyramid') },
  'San Francisco Ferry Building': { text: 'Ferries still leave from behind it, across the bay. Inside is a food hall.', source: wiki('San_Francisco_Ferry_Building') },
  'Coit Tower': { text: 'Built in 1932 and 1933 with money Lillie Hitchcock Coit left to make the city more beautiful. The way up is steep.', source: wiki('Coit_Tower') },
  'Pier 39': { text: 'Shops, a carousel, and wild sea lions that haul out on the docks of its marina.', source: wiki('Pier_39') },
  'Cupid\'s Span': { text: 'Part of a bow and arrow, 70 feet tall, by Claes Oldenburg and Coosje van Bruggen.', source: wiki('Cupid%27s_Span') },
  'Lotta\'s Fountain': { text: 'A gift from the actress Lotta Crabtree in 1875. After the earthquake of 1906 people came here to find each other.', source: wiki('Lotta%27s_Fountain') },
  'Exploratorium': { text: 'A museum of science to touch, founded by the physicist Frank Oppenheimer in 1969. It moved to these piers in 2013.', source: wiki('Exploratorium') },
  'Union Square': { text: 'Named after the rallies held here for the Union army in the Civil War.', source: wiki('Union_Square,_San_Francisco') },
  'Washington Square Park': { text: 'One of the city\'s first parks, set out in 1847, below the towers of Saints Peter and Paul.', source: wiki('Washington_Square_(San_Francisco)') },
  'Lombard Street': { text: 'One steep block with eight hairpin turns. Around two million people come to see it in a year.', source: wiki('Lombard_Street_(San_Francisco)') },
}
/** On the map as sights or parks, but nothing to go and find: a ball field, a second record of the same thing, a dog run, a name with no meaning. */
export const NOT_WORTH_FINDING = /^(w970291481|n6440026713|w287770227|Community Garden|(Koshland Park|Kid Power Park|Page & Laguna) Community Garden|United States Mint|Cityc|MURAL 2|Dog Play Area|Corona Heights Dog Play Area|Buena Vista Dog Run|SoMa West Dog Park|Clarion Alley Mural Project|Ulrich Field)$/
