/**
 * Slice Haven – Easy-to-Update Site Configuration & Menu Data
 * ============================================================
 * Edit this file to update WhatsApp number, Facebook link, prices,
 * flavours, delivery areas, and FAQs without touching the HTML pages.
 */

window.SLICE_HAVEN_CONFIG = {
  business: {
    name: "Slice Haven",
    tagline: "Pick 4 slices. Taste the joy.",
    subTagline: "Handcrafted 4-slice cake boxes baked fresh to order and delivered across Kalutara.",
    whatsappNumber: "94770000000", // Replace with your WhatsApp number (94 + 9 digits, no '+' or spaces)
    displayPhone: "+94 77 000 0000",
    facebookUrl: "https://www.facebook.com/slicehavenkalutara", // Replace with your Facebook page URL
    email: "hello@slicehaven.lk",
    location: "Kalutara, Sri Lanka",
    orderHours: "Daily, 8:30 AM – 8:00 PM",
    currency: "LKR"
  },

  ordering: {
    slicesPerBox: 4,
    allowDuplicateFlavours: true, // Set to false if customers must pick 4 different flavours
    minNoticeDays: 2, // Minimum days ahead for pre-orders
    cutoffTime: "6:00 PM", // Daily order cut-off time
    standardSlicePrice: 480,
    premiumSlicePrice: 650,
    paymentMethods: [
      { id: "cod", label: "Cash on Delivery", note: "Pay in cash when your box arrives." },
      { id: "bank", label: "Bank Transfer", note: "We will share bank details on WhatsApp to confirm your order." }
    ],
    timeSlots: [
      { id: "morning", label: "Morning", window: "9:00 AM – 12:00 PM" },
      { id: "afternoon", label: "Afternoon", window: "1:00 PM – 4:00 PM" },
      { id: "evening", label: "Evening", window: "4:30 PM – 7:00 PM" }
    ]
  },

  deliveryAreas: [
    { name: "Kalutara South", fee: 150, eta: "Morning / Afternoon / Evening", zone: "Core" },
    { name: "Kalutara North", fee: 150, eta: "Morning / Afternoon / Evening", zone: "Core" },
    { name: "Nagoda", fee: 200, eta: "Morning / Afternoon / Evening", zone: "Nearby" },
    { name: "Katukurunda", fee: 200, eta: "Morning / Afternoon / Evening", zone: "Nearby" },
    { name: "Waskaduwa", fee: 250, eta: "Afternoon / Evening", zone: "Nearby" },
    { name: "Payagala", fee: 300, eta: "Afternoon / Evening", zone: "Extended" },
    { name: "Dodangoda", fee: 350, eta: "Afternoon / Evening", zone: "Extended" },
    { name: "Wadduwa", fee: 350, eta: "Afternoon / Evening", zone: "Extended" },
    { name: "Maggona", fee: 350, eta: "Afternoon / Evening", zone: "Extended" },
    { name: "Beruwala", fee: 400, eta: "Afternoon / Evening", zone: "Extended" }
  ],

  categories: [
    { id: "all", label: "All Flavours" },
    { id: "velvet", label: "Velvet Cakes" },
    { id: "sponge", label: "Sponge Cakes" },
    { id: "cream", label: "Cream Cakes" },
    { id: "classic", label: "Classic Cakes" },
    { id: "eggless", label: "Eggless Slices" },
    { id: "swiss-roll", label: "Swiss Rolls" },
    { id: "premium", label: "Premium Flavours" }
  ],

  flavours: [
    // --- Velvet Cakes ---
    {
      id: "red-velvet",
      name: "Red Velvet",
      category: "velvet",
      categoryLabel: "Velvet Cakes",
      description: "Plush crimson cocoa sponge layered with silky cream cheese frosting.",
      price: 480,
      tier: "Standard",
      tags: ["Popular"],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/1_red_velvet.png",
      swatch: "#B93748",
      popular: true,
      chartOrder: 1
    },
    {
      id: "chocolate-velvet",
      name: "Chocolate Velvet",
      category: "velvet",
      categoryLabel: "Velvet Cakes",
      description: "Velvety cocoa crumb finished with whipped milk chocolate ganache.",
      price: 480,
      tier: "Standard",
      tags: ["Popular"],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/2_chocolate_velvet.png",
      swatch: "#5A3327",
      popular: true,
      chartOrder: 2
    },
    {
      id: "black-velvet",
      name: "Black Velvet",
      category: "velvet",
      categoryLabel: "Velvet Cakes",
      description: "Deep dark cocoa sponge with smooth vanilla bean cream frosting.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/3_black_velvet.png",
      swatch: "#2D211E",
      popular: false,
      chartOrder: 3
    },
    {
      id: "white-velvet",
      name: "White Velvet",
      category: "velvet",
      categoryLabel: "Velvet Cakes",
      description: "Tender almond-scented white crumb paired with whipped buttercream.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten", "Tree Nuts"],
      image: "assets/cakes n/4_white_velvet.png",
      swatch: "#F3E6D8",
      popular: false,
      chartOrder: 4
    },
    {
      id: "blue-velvet",
      name: "Blue Velvet",
      category: "velvet",
      categoryLabel: "Velvet Cakes",
      description: "Playful blueberry-kissed velvet sponge topped with cream cheese icing.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/5_blue_velvet.png",
      swatch: "#4F7CAC",
      popular: false,
      chartOrder: 5
    },
    {
      id: "green-velvet",
      name: "Green Velvet (Pandan)",
      category: "velvet",
      categoryLabel: "Velvet Cakes",
      description: "Fragrant pandan & vanilla velvet cake with light coconut cream frosting.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/6_green_velvet.png",
      swatch: "#639A67",
      popular: false,
      chartOrder: 6
    },

    // --- Sponge Cakes ---
    {
      id: "vanilla-cloud-sponge",
      name: "Vanilla Cloud Sponge",
      category: "sponge",
      categoryLabel: "Sponge Cakes",
      description: "Feather-light golden sponge infused with Madagascar vanilla essence.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/1_vanilla_sponge.png",
      swatch: "#F4D58D",
      popular: false,
      chartOrder: 7
    },
    {
      id: "mocha-coffee-sponge",
      name: "Mocha Espresso Sponge",
      category: "sponge",
      categoryLabel: "Sponge Cakes",
      description: "Airy Ceylon-roasted coffee sponge layered with espresso cream.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/6_coffee_sponge.png",
      swatch: "#8B5E3C",
      popular: false,
      chartOrder: 8
    },

    // --- Cream Cakes ---
    {
      id: "strawberry-fresh-cream",
      name: "Strawberry Fresh Cream",
      category: "cream",
      categoryLabel: "Cream Cakes",
      description: "Soft sponge layered with whipped dairy cream and homemade berry compote.",
      price: 480,
      tier: "Standard",
      tags: ["Popular"],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/3_strawberry_cream.png",
      swatch: "#E87A88",
      popular: true,
      chartOrder: 9
    },
    {
      id: "mango-passion-cream",
      name: "Mango Passion Cream",
      category: "cream",
      categoryLabel: "Cream Cakes",
      description: "Tropical mango puree and tangy passionfruit curd folded into light cream.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/6_mango_cream.png",
      swatch: "#F2A65A",
      popular: false,
      chartOrder: 10
    },

    // --- Classic Cakes ---
    {
      id: "classic-vanilla",
      name: "Classic Vanilla Butter",
      category: "classic",
      categoryLabel: "Classic Cakes",
      description: "Rich Sri Lankan-style butter cake with a delicate vanilla buttercream swirl.",
      price: 480,
      tier: "Standard",
      tags: ["Popular"],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/1_vanilla_cake.png",
      swatch: "#F6C97E",
      popular: true,
      chartOrder: 11
    },
    {
      id: "classic-chocolate",
      name: "Classic Chocolate Fudge",
      category: "classic",
      categoryLabel: "Classic Cakes",
      description: "Moist double-chocolate cake coated in rich, glossy dark fudge.",
      price: 480,
      tier: "Standard",
      tags: ["Popular"],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/2_chocolate_cake.png",
      swatch: "#4A2C2A",
      popular: true,
      chartOrder: 12
    },
    {
      id: "banana-walnut",
      name: "Spiced Banana Walnut",
      category: "classic",
      categoryLabel: "Classic Cakes",
      description: "Caramelised ripe banana crumb studded with toasted walnuts and warm spice.",
      price: 480,
      tier: "Standard",
      tags: ["Popular"],
      allergens: ["Dairy", "Eggs", "Gluten", "Tree Nuts"],
      image: "assets/cakes n/3_banana_cake.png",
      swatch: "#C68B59",
      popular: true,
      chartOrder: 13
    },
    {
      id: "carrot-cinnamon",
      name: "Carrot & Cinnamon",
      category: "classic",
      categoryLabel: "Classic Cakes",
      description: "Moist spiced carrot cake finished with tangy cream cheese frosting.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten", "Tree Nuts"],
      image: "assets/cakes n/4_carrot_cake.png",
      swatch: "#D97B43",
      popular: false,
      chartOrder: 14
    },
    {
      id: "zesty-lemon",
      name: "Zesty Lemon Drizzle",
      category: "classic",
      categoryLabel: "Classic Cakes",
      description: "Bright citrus butter sponge glazed with crisp sweet-tart lemon icing.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/5_lemon_cake.png",
      swatch: "#E8D263",
      popular: false,
      chartOrder: 15
    },
    {
      id: "chocolate-marble",
      name: "Chocolate Marble",
      category: "classic",
      categoryLabel: "Classic Cakes",
      description: "Swirls of buttery vanilla and rich cocoa baked into a tender tea-time slice.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/6_marble_cake.png",
      swatch: "#A47551",
      popular: false,
      chartOrder: 16
    },

    // --- Eggless Slice Cakes ---
    {
      id: "eggless-chocolate-truffle",
      name: "Eggless Chocolate Truffle",
      category: "eggless",
      categoryLabel: "Eggless Slices",
      description: "100% egg-free dark chocolate sponge with rich whipped truffle ganache.",
      price: 480,
      tier: "Standard",
      tags: ["Eggless"],
      allergens: ["Dairy", "Gluten"],
      image: "assets/cakes n/1_chocolate_moist.png",
      swatch: "#3E2723",
      popular: false,
      chartOrder: 17
    },
    {
      id: "eggless-vanilla-berry",
      name: "Eggless Vanilla Berry",
      category: "eggless",
      categoryLabel: "Eggless Slices",
      description: "Soft eggless vanilla sponge topped with whipped cream and berry jam.",
      price: 480,
      tier: "Standard",
      tags: ["Eggless"],
      allergens: ["Dairy", "Gluten"],
      image: "assets/cakes n/1_vanilla_cream.png",
      swatch: "#DF8593",
      popular: false,
      chartOrder: 18
    },

    // --- Swiss Rolls ---
    {
      id: "berry-swiss-roll",
      name: "Strawberry Jam Swiss Roll",
      category: "swiss-roll",
      categoryLabel: "Swiss Rolls",
      description: "Delicate rolled sponge swirled with sweet strawberry jam and vanilla cream.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/images/swiss-rolls.jpg",
      swatch: "#D86C70",
      popular: false,
      chartOrder: 19
    },
    {
      id: "chocolate-swiss-roll",
      name: "Dark Chocolate Swiss Roll",
      category: "swiss-roll",
      categoryLabel: "Swiss Rolls",
      description: "Cocoa sponge rolled around airy chocolate mousse cream and cocoa dusting.",
      price: 480,
      tier: "Standard",
      tags: [],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/images/swiss-rolls.jpg",
      swatch: "#6B4235",
      popular: false,
      chartOrder: 20
    },

    // --- Premium Flavours ---
    {
      id: "biscoff-caramel",
      name: "Lotus Biscoff Caramel",
      category: "premium",
      categoryLabel: "Premium Flavours",
      description: "Spiced caramel sponge layered with Biscoff spread, whipped mascarpone & biscuit crunch.",
      price: 650,
      tier: "Premium",
      tags: ["Premium", "Popular"],
      allergens: ["Dairy", "Eggs", "Gluten"],
      image: "assets/cakes n/4_coffee_cream.png",
      swatch: "#B87333",
      popular: false,
      chartOrder: null
    },
    {
      id: "nutella-hazelnut",
      name: "Nutella Hazelnut Crunch",
      category: "premium",
      categoryLabel: "Premium Flavours",
      description: "Rich chocolate cake layered with Nutella cream and roasted Piedmont-style hazelnuts.",
      price: 650,
      tier: "Premium",
      tags: ["Premium"],
      allergens: ["Dairy", "Eggs", "Gluten", "Tree Nuts"],
      image: "assets/cakes n/2_chocolate_cream.png",
      swatch: "#7C4D3A",
      popular: false,
      chartOrder: null
    },
    {
      id: "pistachio-rose",
      name: "Pistachio Rose Velvet",
      category: "premium",
      categoryLabel: "Premium Flavours",
      description: "Nutty roasted pistachio sponge with fragrant rosewater cream and crushed pistachios.",
      price: 650,
      tier: "Premium",
      tags: ["Premium"],
      allergens: ["Dairy", "Eggs", "Gluten", "Tree Nuts"],
      image: "assets/cakes n/5_matcha_sponge.png",
      swatch: "#8DAA6D",
      popular: false,
      chartOrder: null
    }
  ],

  reviews: [
    {
      author: "Dilani Perera",
      area: "Kalutara South",
      rating: 5,
      source: "Facebook Review (Sample)",
      quote: "Ordered a 4-slice box for our office tea break—everyone got their favourite flavour! The Red Velvet and Banana Walnut were so fresh."
    },
    {
      author: "Kasun Jayasinghe",
      area: "Nagoda",
      rating: 5,
      source: "Facebook Review (Sample)",
      quote: "Best idea for small families. Instead of buying one whole cake, we tried Lotus Biscoff, Chocolate Fudge, Vanilla, and Strawberry Cream."
    },
    {
      author: "Nethmi Silva",
      area: "Kalutara North",
      rating: 5,
      source: "Facebook Review (Sample)",
      quote: "Super easy to order on my phone and send via WhatsApp. Packaging was neat and ready right on time for my sister's birthday."
    }
  ],

  faqs: [
    {
      question: "How far ahead should I pre-order?",
      answer: "We bake every box fresh to order, so please place your pre-order at least 2 days in advance before our 6:00 PM daily cut-off. For weekend boxes or larger group orders, 3–4 days ahead is recommended."
    },
    {
      question: "Can I choose all 4 slices as different flavours?",
      answer: "Yes! That is the whole joy of Slice Haven. Pick 4 completely different flavours, or double up on your favourites—you are in full control of all 4 slots in your box."
    },
    {
      question: "Do you have eggless options?",
      answer: "Yes! We offer Eggless Chocolate Truffle and Eggless Vanilla Berry slices. Please note that our kitchen also handles eggs, dairy, gluten, and nuts, so let us know in your order notes if someone has a severe allergy."
    },
    {
      question: "Which areas do you deliver to?",
      answer: "At launch, we deliver across the Kalutara area—including Kalutara South, Kalutara North, Nagoda, Katukurunda, Waskaduwa, Payagala, Wadduwa, Dodangoda, Maggona, and Beruwala. Delivery fees range from LKR 150 to LKR 400 depending on distance."
    },
    {
      question: "How do I pay?",
      answer: "We accept Cash on Delivery and Bank Transfer. Once you send your pre-order on WhatsApp, we will confirm availability and share our bank details if you prefer to pay by transfer."
    },
    {
      question: "Can I change or cancel my order?",
      answer: "Yes—just message us on WhatsApp at least 24 hours before your scheduled delivery date and we will gladly update your flavours, time slot, or cancel your pre-order."
    },
    {
      question: "How should I store the cake and how long does it last?",
      answer: "Classic butter and velvet slices stay delicious in an airtight container at cool room temperature for 1 day, or refrigerated for up to 3–4 days. Fresh Cream slices should be refrigerated immediately and enjoyed within 2 days. Bring butter/velvet slices to room temperature for 15 minutes before eating for the softest crumb!"
    }
  ]
};

(function applyAdminPreviewConfig() {
  try {
    const raw = localStorage.getItem("sliceHavenAdminConfigV1");
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && typeof saved === "object" && saved.business && Array.isArray(saved.flavours)) {
      window.SLICE_HAVEN_CONFIG = saved;
    }
  } catch (_) {}
})();
