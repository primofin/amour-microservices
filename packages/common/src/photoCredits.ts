// Real product photos from Wikimedia Commons (free licences; CC BY / CC BY-SA require the credit shown on the credits page).
// Products not listed here keep their placeholder pictures. Used by product-service (seed) and the web credits page.
export interface PhotoCredit {
  url: string
  title: string
  author: string
  license: string
  source: string
}
export const PHOTO_CREDITS: Record<string, { product: string; photos: PhotoCredit[] }> = {
  'leather-belt': {
    product: 'Leather belt',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Belt-clothing.jpg/960px-Belt-clothing.jpg',
        title: 'Belt-clothing.jpg',
        author: 'Evan-Amos',
        license: 'Public domain',
        source: 'https://commons.wikimedia.org/wiki/File:Belt-clothing.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Germany_Belt-and-Buckle-02.jpg/960px-Germany_Belt-and-Buckle-02.jpg',
        title: 'Germany Belt-and-Buckle-02.jpg',
        author: 'CEphoto, Uwe Aranas',
        license: 'CC BY-SA 3.0',
        source: 'https://commons.wikimedia.org/wiki/File:Germany_Belt-and-Buckle-02.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/Woven_Leather_Belt_-_Macro_%2849851869996%29.jpg/960px-Woven_Leather_Belt_-_Macro_%2849851869996%29.jpg',
        title: 'Woven Leather Belt - Macro (49851869996).jpg',
        author: 'Ajay Suresh from New York, NY, USA',
        license: 'CC BY 2.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Woven_Leather_Belt_-_Macro_(49851869996).jpg',
      },
    ],
  },
  'canvas-tote': {
    product: 'Canvas tote bag',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Canvas_two-tone_tote_Navy_and_Natural7_%289038437258%29.jpg/960px-Canvas_two-tone_tote_Navy_and_Natural7_%289038437258%29.jpg',
        title: 'Canvas two-tone tote Navy and Natural7 (9038437258).jpg',
        author: 'Tom Beatty',
        license: 'CC BY 2.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Canvas_two-tone_tote_Navy_and_Natural7_(9038437258).jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Baghashtag-Kanvas-Bez-Canta.jpg/960px-Baghashtag-Kanvas-Bez-Canta.jpg',
        title: 'Baghashtag-Kanvas-Bez-Canta.jpg',
        author: 'Efkanakbiyik',
        license: 'CC0',
        source: 'https://commons.wikimedia.org/wiki/File:Baghashtag-Kanvas-Bez-Canta.jpg',
      },
    ],
  },
  'denim-jacket': {
    product: 'Denim jacket',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Denim_Jacket_%2851079649933%29.jpg/960px-Denim_Jacket_%2851079649933%29.jpg',
        title: 'Denim Jacket (51079649933).jpg',
        author: 'ajay_suresh',
        license: 'CC BY 2.0',
        source: 'https://commons.wikimedia.org/wiki/File:Denim_Jacket_(51079649933).jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Jean_jacket.jpg/960px-Jean_jacket.jpg',
        title: 'Jean jacket.jpg',
        author: 'NikosLikomitros',
        license: 'CC0',
        source: 'https://commons.wikimedia.org/wiki/File:Jean_jacket.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Denim_Jacket_Pocket_-_Macro_%2849851869231%29.jpg/960px-Denim_Jacket_Pocket_-_Macro_%2849851869231%29.jpg',
        title: 'Denim Jacket Pocket - Macro (49851869231).jpg',
        author: 'Ajay Suresh from New York, NY, USA',
        license: 'CC BY 2.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Denim_Jacket_Pocket_-_Macro_(49851869231).jpg',
      },
    ],
  },
  'puffer-jacket': {
    product: 'Down puffer jacket',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Adidas_Helionic_Down_Jacket.jpg/960px-Adidas_Helionic_Down_Jacket.jpg',
        title: 'Adidas Helionic Down Jacket.jpg',
        author: 'Adenosine Triphosphate',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Adidas_Helionic_Down_Jacket.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/The_North_Face_Mountain_Light_Triclimate_Down_Jacket.jpg/960px-The_North_Face_Mountain_Light_Triclimate_Down_Jacket.jpg',
        title: 'The North Face Mountain Light Triclimate Down Jacket.jpg',
        author: 'Adenosine Triphosphate',
        license: 'CC BY-SA 4.0',
        source:
          'https://commons.wikimedia.org/wiki/File:The_North_Face_Mountain_Light_Triclimate_Down_Jacket.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Men%27s_black_PVC_down_jacket_03.jpg/960px-Men%27s_black_PVC_down_jacket_03.jpg',
        title: "Men's black PVC down jacket 03.jpg",
        author: 'Ralph Schulz',
        license: 'CC BY-SA 3.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Men%27s_black_PVC_down_jacket_03.jpg',
      },
    ],
  },
  'running-sneakers': {
    product: 'Running sneakers',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Asics_Gel-Cumulus_22.jpg/960px-Asics_Gel-Cumulus_22.jpg',
        title: 'Asics Gel-Cumulus 22.jpg',
        author: 'Petar Milošević',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Asics_Gel-Cumulus_22.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/On_Cloud_Running_Shoes.jpg/960px-On_Cloud_Running_Shoes.jpg',
        title: 'On Cloud Running Shoes.jpg',
        author: 'Aw1805',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:On_Cloud_Running_Shoes.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Brooks_Adrenaline_GTS_18.jpg/960px-Brooks_Adrenaline_GTS_18.jpg',
        title: 'Brooks Adrenaline GTS 18.jpg',
        author: 'JSFarman',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Brooks_Adrenaline_GTS_18.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Reebok_Royal_Glide_Ripple_Clip_shoe.jpg/960px-Reebok_Royal_Glide_Ripple_Clip_shoe.jpg',
        title: 'Reebok Royal Glide Ripple Clip shoe.jpg',
        author: 'Petar Milošević',
        license: 'CC BY-SA 4.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Reebok_Royal_Glide_Ripple_Clip_shoe.jpg',
      },
    ],
  },
  'quilted-vest': {
    product: 'Quilted vest',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Adidas_Helionic_Down_vest.jpg/960px-Adidas_Helionic_Down_vest.jpg',
        title: 'Adidas Helionic Down vest.jpg',
        author: 'Adenosine Triphosphate',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Adidas_Helionic_Down_vest.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Jack_Wolfskin%2C_OutDoor_2018%2C_Friedrichshafen_%281X7A0399%29.jpg/960px-Jack_Wolfskin%2C_OutDoor_2018%2C_Friedrichshafen_%281X7A0399%29.jpg',
        title: 'Jack Wolfskin, OutDoor 2018, Friedrichshafen (1X7A0399).jpg',
        author: 'Matti Blume',
        license: 'CC BY-SA 4.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Jack_Wolfskin,_OutDoor_2018,_Friedrichshafen_(1X7A0399).jpg',
      },
    ],
  },
  'highwaist-jeans': {
    product: 'High-waist jeans',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Woman_wearing_high-waisted_jeans_with_exposed_button_fly.jpg/960px-Woman_wearing_high-waisted_jeans_with_exposed_button_fly.jpg',
        title: 'Woman wearing high-waisted jeans with exposed button fly.jpg',
        author: 'Pyelno',
        license: 'CC0',
        source:
          'https://commons.wikimedia.org/wiki/File:Woman_wearing_high-waisted_jeans_with_exposed_button_fly.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Black_leather_belt_worn_with_high-waisted_jeans.jpg/960px-Black_leather_belt_worn_with_high-waisted_jeans.jpg',
        title: 'Black leather belt worn with high-waisted jeans.jpg',
        author: 'Pyelno',
        license: 'CC0',
        source:
          'https://commons.wikimedia.org/wiki/File:Black_leather_belt_worn_with_high-waisted_jeans.jpg',
      },
    ],
  },
  'knit-cardigan': {
    product: 'Knit cardigan',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/A_woman_stands_outdoors%2C_holding_a_vintage_camera_in_one_hand.jpg/960px-A_woman_stands_outdoors%2C_holding_a_vintage_camera_in_one_hand.jpg',
        title: 'A woman stands outdoors, holding a vintage camera in one hand.jpg',
        author: 'Shixart1985',
        license: 'CC BY 2.0',
        source:
          'https://commons.wikimedia.org/wiki/File:A_woman_stands_outdoors,_holding_a_vintage_camera_in_one_hand.jpg',
      },
    ],
  },
  'kids-cardigan': {
    product: 'Wool-blend cardigan',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Child%27s_cardigan%2C_made_by_Una_McRae%2C_1970s%2C_wool%2C_plastic_buttons_-_Wellington_Museum_-_Wellington%2C_NZ_-_DSC00083.jpg/960px-Child%27s_cardigan%2C_made_by_Una_McRae%2C_1970s%2C_wool%2C_plastic_buttons_-_Wellington_Museum_-_Wellington%2C_NZ_-_DSC00083.jpg',
        title:
          "Child's cardigan, made by Una McRae, 1970s, wool, plastic buttons - Wellington Museum - Wellington, NZ - DSC00083.jpg",
        author: 'Daderot',
        license: 'CC0',
        source:
          'https://commons.wikimedia.org/wiki/File:Child%27s_cardigan,_made_by_Una_McRae,_1970s,_wool,_plastic_buttons_-_Wellington_Museum_-_Wellington,_NZ_-_DSC00083.jpg',
      },
    ],
  },
  'trench-coat': {
    product: 'Classic trench coat',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Woman_wearing_trench_coat.jpg/960px-Woman_wearing_trench_coat.jpg',
        title: 'Woman wearing trench coat.jpg',
        author: 'Bartholomewjuniper',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Woman_wearing_trench_coat.jpg',
      },
    ],
  },
  'yoga-leggings': {
    product: 'Cotton yoga leggings',
    photos: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/5/55/Christmas_Present_Leggings.png_unscaled',
        title: 'Christmas Present Leggings.png',
        author: 'AllenRaySmith',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Christmas_Present_Leggings.png',
      },
    ],
  },
  'wool-blazer': {
    product: 'Wool blazer',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Loto_Casual_Blazers_%28125%29.jpg/960px-Loto_Casual_Blazers_%28125%29.jpg',
        title: 'Loto Casual Blazers (125).jpg',
        author: 'Amanvrm',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Loto_Casual_Blazers_(125).jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Confident_elegant_man_%28Unsplash%29.jpg/960px-Confident_elegant_man_%28Unsplash%29.jpg',
        title: 'Confident elegant man (Unsplash).jpg',
        author: 'Olu Eletu flenjoore',
        license: 'CC0',
        source:
          'https://commons.wikimedia.org/wiki/File:Confident_elegant_man_(Unsplash).jpg',
      },
    ],
  },
  'rain-boots': {
    product: 'Waterproof boots',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Child_wearing_red_ladybug_rain_boots_walks_across_grass_outdoors.jpg/960px-Child_wearing_red_ladybug_rain_boots_walks_across_grass_outdoors.jpg',
        title: 'Child wearing red ladybug rain boots walks across grass outdoors.jpg',
        author: 'Shixart1985',
        license: 'CC BY 2.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Child_wearing_red_ladybug_rain_boots_walks_across_grass_outdoors.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Child_with_Hill_Rag_Newsstand.jpg/960px-Child_with_Hill_Rag_Newsstand.jpg',
        title: 'Child with Hill Rag Newsstand.jpg',
        author: 'Ektb3840',
        license: 'CC BY-SA 4.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Child_with_Hill_Rag_Newsstand.jpg',
      },
    ],
  },
  'fleece-hoodie': {
    product: 'Fleece hoodie',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/ChildWearingHoodie.jpg/960px-ChildWearingHoodie.jpg',
        title: 'ChildWearingHoodie.jpg',
        author: 'Photo by M. Rehemtulla',
        license: 'CC BY 2.0',
        source: 'https://commons.wikimedia.org/wiki/File:ChildWearingHoodie.jpg',
      },
    ],
  },
  'kids-puffer': {
    product: 'Kids puffer jacket',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Snowball_girl.jpg/960px-Snowball_girl.jpg',
        title: 'Snowball girl.jpg',
        author: 'Photographer: pierre lascott',
        license: 'CC BY-SA 2.0',
        source: 'https://commons.wikimedia.org/wiki/File:Snowball_girl.jpg',
      },
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Bundle_Up_-_Flickr_-_Czar_Hey.jpg/960px-Bundle_Up_-_Flickr_-_Czar_Hey.jpg',
        title: 'Bundle Up - Flickr - Czar Hey.jpg',
        author: 'Enoch Leung from Canada',
        license: 'CC BY-SA 2.0',
        source:
          'https://commons.wikimedia.org/wiki/File:Bundle_Up_-_Flickr_-_Czar_Hey.jpg',
      },
    ],
  },
  'kids-shorts': {
    product: 'Summer shorts',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/A_child_jumping.jpg/960px-A_child_jumping.jpg',
        title: 'A child jumping.jpg',
        author:
          'No machine-readable author provided. Alessandro Zangrilli assumed (based on copyright clai',
        license: 'Public domain',
        source: 'https://commons.wikimedia.org/wiki/File:A_child_jumping.jpg',
      },
    ],
  },
  'cotton-polo': {
    product: 'Cotton polo',
    photos: [
      {
        url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/NTMT.00804_1.jpg/960px-NTMT.00804_1.jpg',
        title: 'NTMT.00804 1.jpg',
        author: 'Bevaringstenestene, MUHO',
        license: 'CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:NTMT.00804_1.jpg',
      },
    ],
  },
}
