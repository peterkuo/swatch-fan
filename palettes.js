'use strict';

// Curated matte swatch decks (4 decks × 20 cards = 80 original palettes).
const SWATCH_DECKS = Object.freeze([
  {
    id: 'studio',
    labelKey: 'deckStudio',
    swatches: [
      { id: 'ST-01', hex: '#F6F4EE', en: 'Cotton Paper', zh: '棉白紙' },
      { id: 'ST-02', hex: '#EBE6DA', en: 'Raw Linen', zh: '生亞麻' },
      { id: 'ST-03', hex: '#DCD5C6', en: 'Oatmeal', zh: '燕麥米' },
      { id: 'ST-04', hex: '#C6BEB0', en: 'Stone Putty', zh: '灰泥石' },
      { id: 'ST-05', hex: '#A49B8E', en: 'Driftwood', zh: '浮木灰' },
      { id: 'ST-06', hex: '#7A746C', en: 'Warm Slate', zh: '暖石板' },
      { id: 'ST-07', hex: '#4B4843', en: 'Graphite Ash', zh: '石墨灰' },
      { id: 'ST-08', hex: '#262826', en: 'Pine Soot', zh: '松煙墨' },
      { id: 'ST-09', hex: '#D8DFD4', en: 'Morning Mist', zh: '晨霧綠' },
      { id: 'ST-10', hex: '#AEBFAA', en: 'Celadon', zh: '青瓷' },
      { id: 'ST-11', hex: '#7B9481', en: 'Tea Leaf', zh: '霧茶綠' },
      { id: 'ST-12', hex: '#4C6B5B', en: 'Deep Moss', zh: '深苔蘚' },
      { id: 'ST-13', hex: '#2D473C', en: 'Cypress', zh: '檜木青' },
      { id: 'ST-14', hex: '#C6D4DD', en: 'Porcelain Blue', zh: '瓷藍' },
      { id: 'ST-15', hex: '#88A2B5', en: 'Harbor Haze', zh: '港霧藍' },
      { id: 'ST-16', hex: '#4B677C', en: 'Indigo Wash', zh: '水洗靛' },
      { id: 'ST-17', hex: '#2B3E52', en: 'Midnight Ink', zh: '夜墨藍' },
      { id: 'ST-18', hex: '#E1C7B1', en: 'Bisque Clay', zh: '素燒陶' },
      { id: 'ST-19', hex: '#BF8E6F', en: 'Cedar Kraft', zh: '杉牛皮' },
      { id: 'ST-20', hex: '#8E5A42', en: 'Kiln Brick', zh: '窯磚褐' }
    ]
  },
  {
    id: 'muted',
    labelKey: 'deckMuted',
    swatches: [
      { id: 'MT-01', hex: '#EFE4E1', en: 'Blush Chalk', zh: '粉筆櫻' },
      { id: 'MT-02', hex: '#DEC1BC', en: 'Dusty Rose', zh: '乾燥玫瑰' },
      { id: 'MT-03', hex: '#C59A96', en: 'Muted Mauve', zh: '煙藕粉' },
      { id: 'MT-04', hex: '#A47171', en: 'Dried Fig', zh: '無花果' },
      { id: 'MT-05', hex: '#7A4F53', en: 'Plum Ash', zh: '梅灰' },
      { id: 'MT-06', hex: '#E6E1EB', en: 'Wisteria Fog', zh: '藤霧紫' },
      { id: 'MT-07', hex: '#C6BBD3', en: 'Soft Iris', zh: '柔鳶尾' },
      { id: 'MT-08', hex: '#9A8CAE', en: 'Twilight Lilac', zh: '暮丁香' },
      { id: 'MT-09', hex: '#6E6381', en: 'Slate Plum', zh: '石板紫' },
      { id: 'MT-10', hex: '#DCE4EB', en: 'Cloud Blue', zh: '雲灰藍' },
      { id: 'MT-11', hex: '#AEC0CF', en: 'Nordic Fog', zh: '北歐霧' },
      { id: 'MT-12', hex: '#7F99AE', en: 'Faded Denim', zh: '舊丹寧' },
      { id: 'MT-13', hex: '#557084', en: 'Storm Grey', zh: '嵐藍灰' },
      { id: 'MT-14', hex: '#D8E3DF', en: 'Eucalyptus', zh: '尤加利' },
      { id: 'MT-15', hex: '#ACC3BC', en: 'Sea Glass', zh: '海玻璃' },
      { id: 'MT-16', hex: '#7DA098', en: 'Fjord Green', zh: '峽灣綠' },
      { id: 'MT-17', hex: '#F1E6CE', en: 'Butter Milk', zh: '奶酪黃' },
      { id: 'MT-18', hex: '#DDC89F', en: 'Muted Straw', zh: '麥草米' },
      { id: 'MT-19', hex: '#C5AA7E', en: 'Warm Sand', zh: '暖沙金' },
      { id: 'MT-20', hex: '#9D8360', en: 'Dry Reed', zh: '枯蘆褐' }
    ]
  },
  {
    id: 'earth',
    labelKey: 'deckEarth',
    swatches: [
      { id: 'EA-01', hex: '#F2ECE1', en: 'Sea Salt', zh: '海鹽' },
      { id: 'EA-02', hex: '#E3D4BC', en: 'Sandstone', zh: '砂岩' },
      { id: 'EA-03', hex: '#D4B68A', en: 'Desert Dune', zh: '沙丘' },
      { id: 'EA-04', hex: '#C2955B', en: 'Raw Ochre', zh: '黃赭石' },
      { id: 'EA-05', hex: '#A5723E', en: 'Amber Resin', zh: '琥珀膠' },
      { id: 'EA-06', hex: '#E7C1AE', en: 'River Silt', zh: '河泥粉' },
      { id: 'EA-07', hex: '#CC8A6B', en: 'Terracotta', zh: '赤陶橘' },
      { id: 'EA-08', hex: '#AD6143', en: 'Burnt Sienna', zh: '焦赭紅' },
      { id: 'EA-09', hex: '#86422C', en: 'Iron Oxide', zh: '鐵鏽棕' },
      { id: 'EA-10', hex: '#5D3628', en: 'Roast Walnut', zh: '焙胡桃' },
      { id: 'EA-11', hex: '#3E2720', en: 'Dark Espresso', zh: '深濃咖' },
      { id: 'EA-12', hex: '#DCE0CF', en: 'Lichen', zh: '地衣' },
      { id: 'EA-13', hex: '#B4BA94', en: 'Dry Sage', zh: '乾鼠尾草' },
      { id: 'EA-14', hex: '#878E5E', en: 'Olive Leaf', zh: '橄欖葉' },
      { id: 'EA-15', hex: '#5D663E', en: 'Forest Moss', zh: '林間苔' },
      { id: 'EA-16', hex: '#38462E', en: 'Deep Pine', zh: '深松針' },
      { id: 'EA-17', hex: '#8F9DA6', en: 'Pebble Mist', zh: '卵石霧' },
      { id: 'EA-18', hex: '#5E6E78', en: 'River Shale', zh: '頁岩青' },
      { id: 'EA-19', hex: '#3C464D', en: 'Basalt', zh: '玄武岩' },
      { id: 'EA-20', hex: '#23282B', en: 'Obsidian', zh: '黑曜石' }
    ]
  },
  {
    id: 'vivid',
    labelKey: 'deckVivid',
    swatches: [
      { id: 'VV-01', hex: '#C83E37', en: 'Vermilion', zh: '朱砂紅' },
      { id: 'VV-02', hex: '#A82638', en: 'Crimson', zh: '茜草紅' },
      { id: 'VV-03', hex: '#E0643B', en: 'Persimmon', zh: '熟柿橘' },
      { id: 'VV-04', hex: '#E99430', en: 'Marigold', zh: '萬壽菊' },
      { id: 'VV-05', hex: '#D9B126', en: 'Mustard Gold', zh: '芥末黃' },
      { id: 'VV-06', hex: '#F2DC6D', en: 'Lemon Zest', zh: '檸檬黃' },
      { id: 'VV-07', hex: '#6BA353', en: 'Spring Leaf', zh: '春芽綠' },
      { id: 'VV-08', hex: '#1F8A5C', en: 'Emerald', zh: '祖母綠' },
      { id: 'VV-09', hex: '#156B5E', en: 'Malachite', zh: '孔雀石' },
      { id: 'VV-10', hex: '#1F8A9C', en: 'Lagoon Teal', zh: '潟湖青' },
      { id: 'VV-11', hex: '#2E6FA3', en: 'Cerulean', zh: '天青藍' },
      { id: 'VV-12', hex: '#1F4B99', en: 'Cobalt', zh: '鈷藍' },
      { id: 'VV-13', hex: '#28327A', en: 'Ultramarine', zh: '群青' },
      { id: 'VV-14', hex: '#5D4491', en: 'Iris Violet', zh: '菫紫' },
      { id: 'VV-15', hex: '#8F3E7A', en: 'Mulberry', zh: '桑椹紫' },
      { id: 'VV-16', hex: '#C44B78', en: 'Camellia', zh: '山茶桃' },
      { id: 'VV-17', hex: '#F7F7F5', en: 'Pure Chalk', zh: '純白堊' },
      { id: 'VV-18', hex: '#C8CCCE', en: 'Silver Ink', zh: '銀灰墨' },
      { id: 'VV-19', hex: '#4B5257', en: 'Lead Grey', zh: '鉛灰' },
      { id: 'VV-20', hex: '#15171A', en: 'Carbon Black', zh: '碳黑' }
    ]
  }
]);

const SWATCH_BY_ID = Object.freeze(
  Object.fromEntries(
    SWATCH_DECKS.flatMap(deck => deck.swatches.map(swatch => [swatch.id, { ...swatch, deckId: deck.id }]))
  )
);

const ALL_SWATCHES = Object.freeze(
  SWATCH_DECKS.flatMap(deck => deck.swatches.map(swatch => ({ ...swatch, deckId: deck.id })))
);

if (typeof module !== 'undefined') module.exports = { SWATCH_DECKS, SWATCH_BY_ID, ALL_SWATCHES };
