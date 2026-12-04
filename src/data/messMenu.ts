import { MealMenu } from '../types';

export interface WeeklyMenu {
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, etc.
  meals: MealMenu[];
}

export interface MonthlyMenu {
  date: number; // 1 to 31
  dayName: string;
  meals: MealMenu[];
}

export const HARDCODED_MESS_MENU: WeeklyMenu[] = [
  {
    dayOfWeek: 1, // Monday
    meals: [
      { slot: 'breakfast', items: [{ name: 'Uttapam', estCalories: 150 }, { name: 'Coconut Chutney', estCalories: 50 }, { name: 'Sambar', estCalories: 80 }, { name: 'White Bread / Butter / Jam', estCalories: 150 }, { name: 'Sprouts / 1 small apple', estCalories: 50 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }, { name: 'Omelette', estCalories: 120 }] },
      { slot: 'lunch', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Dal Tadka', estCalories: 150 }, { name: 'Aloo Matar', estCalories: 180 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Raita', estCalories: 80 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }] },
      { slot: 'snacks', items: [{ name: 'Veg Sandwich', estCalories: 200 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }] },
      { slot: 'dinner', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Dal Makhani', estCalories: 200 }, { name: 'Paneer Bhurji', estCalories: 250 }, { name: 'Jeera Rice', estCalories: 180 }, { name: 'Gulab Jamun', estCalories: 150 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }, { name: 'Milk / Bournvita', estCalories: 120 }] }
    ]
  },
  {
    dayOfWeek: 2, // Tuesday
    meals: [
      { slot: 'breakfast', items: [{ name: 'Idli (4 Pcs) / Dosa (2 Pcs)', estCalories: 200 }, { name: 'Coconut Chutney', estCalories: 50 }, { name: 'Sambar', estCalories: 80 }, { name: 'White Bread / Butter / Jam', estCalories: 150 }, { name: 'Sprouts / 1 small apple', estCalories: 50 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }, { name: 'Omelette', estCalories: 120 }] },
      { slot: 'lunch', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Puri / Chapati', estCalories: 150 }, { name: 'Dal Makhani / Dal Tadka', estCalories: 180 }, { name: 'Mix Veg', estCalories: 120 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Raita / Curd', estCalories: 80 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }] },
      { slot: 'snacks', items: [{ name: 'Aloo Samosa (1 Pcs) / Pav Bhaji', estCalories: 250 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }] },
      { slot: 'dinner', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Puri / Chapati', estCalories: 150 }, { name: 'Rajma Masala', estCalories: 200 }, { name: 'Palak Paneer', estCalories: 220 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Gulab Jamun', estCalories: 150 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }, { name: 'Milk / Bournvita', estCalories: 120 }] }
    ]
  },
  {
    dayOfWeek: 3, // Wednesday
    meals: [
      { slot: 'breakfast', items: [{ name: 'Vada (3 Pcs) / Pongal', estCalories: 220 }, { name: 'Coconut Chutney', estCalories: 50 }, { name: 'Sambar', estCalories: 80 }, { name: 'White Bread / Butter / Jam', estCalories: 150 }, { name: 'Sprouts / 1 small apple', estCalories: 50 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }, { name: 'Omelette', estCalories: 120 }] },
      { slot: 'lunch', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Chana Dal', estCalories: 140 }, { name: 'Bhindi Masala', estCalories: 110 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Curd', estCalories: 80 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }] },
      { slot: 'snacks', items: [{ name: 'Kachori / Bhel Puri', estCalories: 220 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }] },
      { slot: 'dinner', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Dal Fry', estCalories: 150 }, { name: 'Chicken Curry / Kadai Paneer', estCalories: 250 }, { name: 'Fried Rice', estCalories: 200 }, { name: 'Ice Cream / Kheer', estCalories: 160 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }, { name: 'Milk / Bournvita', estCalories: 120 }] }
    ]
  },
  {
    dayOfWeek: 4, // Thursday
    meals: [
      { slot: 'breakfast', items: [{ name: 'Puri Aloo / Poori Chole', estCalories: 250 }, { name: 'Coconut Chutney', estCalories: 50 }, { name: 'White Bread / Butter / Jam', estCalories: 150 }, { name: 'Sprouts / 1 small apple', estCalories: 50 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }, { name: 'Omelette', estCalories: 120 }] },
      { slot: 'lunch', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Rajma / Chole Curry', estCalories: 180 }, { name: 'Gobi Aloo', estCalories: 130 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Raita', estCalories: 80 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }] },
      { slot: 'snacks', items: [{ name: 'Mirchi Bajji / Veg Cutlet', estCalories: 210 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }] },
      { slot: 'dinner', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Dal Tadka', estCalories: 150 }, { name: 'Veg Korma / Mushroom Masala', estCalories: 180 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Fruit Salad / Halwa', estCalories: 140 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }, { name: "Milk / Bournvita", estCalories: 120 }] }
    ]
  },
  {
    dayOfWeek: 5, // Friday
    meals: [
      { slot: 'breakfast', items: [{ name: 'Pesarattu / Upma', estCalories: 190 }, { name: 'Ginger Chutney', estCalories: 40 }, { name: 'Coconut Chutney', estCalories: 50 }, { name: 'White Bread / Butter / Jam', estCalories: 150 }, { name: 'Sprouts / 1 small apple', estCalories: 50 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }, { name: 'Omelette', estCalories: 120 }] },
      { slot: 'lunch', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Dal Tadka', estCalories: 150 }, { name: 'Baingan Bharta', estCalories: 120 }, { name: 'Jeera Rice', estCalories: 180 }, { name: 'Curd / Lassi', estCalories: 90 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }] },
      { slot: 'snacks', items: [{ name: 'Pasta / Maggi', estCalories: 230 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }] },
      { slot: 'dinner', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Naan / Chapati', estCalories: 180 }, { name: 'Dal Makhani', estCalories: 200 }, { name: 'Egg Curry / Paneer Butter Masala', estCalories: 240 }, { name: "Veg Biryani", estCalories: 260 }, { name: 'Sweet / Rasgulla', estCalories: 150 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }, { name: 'Milk / Bournvita', estCalories: 120 }] }
    ]
  },
  {
    dayOfWeek: 6, // Saturday
    meals: [
      { slot: 'breakfast', items: [{ name: 'Poha / Sevai Upma', estCalories: 180 }, { name: 'Mint Chutney', estCalories: 30 }, { name: 'White Bread / Butter / Jam', estCalories: 150 }, { name: 'Sprouts / 1 small apple', estCalories: 50 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }, { name: 'Omelette', estCalories: 120 }] },
      { slot: 'lunch', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Kadi Pakoda / Sambhar', estCalories: 160 }, { name: 'Aloo Jeera', estCalories: 140 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Curd', estCalories: 80 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }] },
      { slot: 'snacks', items: [{ name: 'Bread Pakoda / Punugulu', estCalories: 220 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }] },
      { slot: 'dinner', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Dal Fry', estCalories: 150 }, { name: 'Aloo Gobi / Chana Masala', estCalories: 160 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Payasam / Kheer', estCalories: 170 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }, { name: 'Milk / Bournvita', estCalories: 120 }] }
    ]
  },
  {
    dayOfWeek: 0, // Sunday
    meals: [
      { slot: 'breakfast', items: [{ name: 'Masala Dosa / Paratha', estCalories: 240 }, { name: 'Coconut Chutney', estCalories: 50 }, { name: 'Sambar', estCalories: 80 }, { name: 'White Bread / Butter / Jam', estCalories: 150 }, { name: 'Sprouts / 1 small apple', estCalories: 50 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }, { name: 'Omelette', estCalories: 120 }] },
      { slot: 'lunch', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Roti', estCalories: 100 }, { name: 'Chicken Dum Biryani / Paneer Biryani', estCalories: 380 }, { name: 'Gravy / Mirchi Ka Salan', estCalories: 150 }, { name: 'Raita', estCalories: 60 }, { name: 'Special Dessert / Ice Cream', estCalories: 180 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }] },
      { slot: 'snacks', items: [{ name: 'Cake / Pastry', estCalories: 200 }, { name: 'Tea / Coffee / Milk', estCalories: 80 }] },
      { slot: 'dinner', items: [{ name: 'Onion & Tomato Salad', estCalories: 30 }, { name: 'Chapati', estCalories: 100 }, { name: 'Dal Tadka', estCalories: 150 }, { name: 'Mix Veg / Kurma', estCalories: 140 }, { name: 'Steamed Rice', estCalories: 150 }, { name: 'Custard / Fruit Bowl', estCalories: 130 }, { name: 'Pickles / Papad / Chutney', estCalories: 40 }, { name: 'Milk / Bournvita', estCalories: 120 }] }
    ]
  }
];

export const MONTHLY_MESS_MENU: MonthlyMenu[] = [
  {
    "date": 1,
    "dayName": "Tuesday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Masala Dosa - 2 Pcs Std Size",
            "estCalories": 250
          },
          {
            "name": "Pav Bhaji",
            "estCalories": 150
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Mint Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Pomegranate Fresh Juice without Sugar",
            "estCalories": 70,
            "isSpecial": true
          },
          {
            "name": "Chocos",
            "estCalories": 150,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Chana Dal Punjabi",
            "estCalories": 160
          },
          {
            "name": "Beetroot Tomato Rasam",
            "estCalories": 150
          },
          {
            "name": "Bisbele Bath",
            "estCalories": 180
          },
          {
            "name": "Kakarakaya (Bitter Gourd) Fry",
            "estCalories": 150
          },
          {
            "name": "Rajma Masala",
            "estCalories": 150
          },
          {
            "name": "Potato Chips",
            "estCalories": 50
          },
          {
            "name": "Dahi Vada",
            "estCalories": 180
          },
          {
            "name": "Dosakaya Tomato Chutney",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Makkan Peda",
            "estCalories": 180,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Aloo Samosa 1 Big Pc",
            "estCalories": 180
          },
          {
            "name": "Tomato Sauce, Salt Mirchi",
            "estCalories": 20
          },
          {
            "name": "Ginger Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Makhani",
            "estCalories": 150
          },
          {
            "name": "Kadamba Sambar",
            "estCalories": 80
          },
          {
            "name": "Mushroom Biryani",
            "estCalories": 250
          },
          {
            "name": "Aloo Mutter Curry",
            "estCalories": 150
          },
          {
            "name": "Dhaba Style Egg Bhurji",
            "estCalories": 170,
            "diet": "non-veg"
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Banana Fruit",
            "estCalories": 90
          },
          {
            "name": "Ginger Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Dhaba Style Double Egg Curry",
            "estCalories": 240,
            "diet": "non-veg",
            "isSpecial": true
          },
          {
            "name": "Dhaba Style Paneer Bhurji",
            "estCalories": 220,
            "diet": "veg",
            "isSpecial": true
          },
          {
            "name": "Brocolli Soup",
            "estCalories": 65,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 2,
    "dayName": "Wednesday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Pesarattu Thin 2 Pcs Std Size",
            "estCalories": 150
          },
          {
            "name": "Tomato Suji Upma",
            "estCalories": 180
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Ginger Chutney",
            "estCalories": 35
          },
          {
            "name": "White Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Ragi Malt with Salt (1 Medium Glass)",
            "estCalories": 80
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Egg Bhurji",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Pineapple Fresh Juice without Sugar",
            "estCalories": 75,
            "isSpecial": true
          },
          {
            "name": "Chocos",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Greek Yogurt Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Methi Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Amaranthus Dal",
            "estCalories": 150
          },
          {
            "name": "Pachi Pulusu",
            "estCalories": 150
          },
          {
            "name": "Bhagara Rice",
            "estCalories": 180
          },
          {
            "name": "Chicken Butter Masala",
            "estCalories": 260,
            "diet": "non-veg"
          },
          {
            "name": "Paneer Butter Masala",
            "estCalories": 150,
            "diet": "veg"
          },
          {
            "name": "Vegetable Jalfrezi",
            "estCalories": 150
          },
          {
            "name": "Papad",
            "estCalories": 50
          },
          {
            "name": "Butter Milk",
            "estCalories": 60
          },
          {
            "name": "Fresh Vegetable Chutney",
            "estCalories": 35
          },
          {
            "name": "Semiya Sabhudhana Kheer",
            "estCalories": 160
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Bhelpuri",
            "estCalories": 180
          },
          {
            "name": "Ginger Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Tomato Dal",
            "estCalories": 150
          },
          {
            "name": "Garlic Rasam",
            "estCalories": 45
          },
          {
            "name": "Desi Masala Macroni Pasta, Tomato Sauce",
            "estCalories": 250
          },
          {
            "name": "Aloo Capsicum Fry",
            "estCalories": 140
          },
          {
            "name": "Soya Chunks Masala",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Muskmelon Cut Fruit",
            "estCalories": 150
          },
          {
            "name": "Lemon Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Tomato Soup with Roasted Bread",
            "estCalories": 130,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 3,
    "dayName": "Thursday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Palak Poori (3 pcs standard size)",
            "estCalories": 240
          },
          {
            "name": "Rice Rava Upma (Dry)",
            "estCalories": 180
          },
          {
            "name": "Chole Curry",
            "estCalories": 150
          },
          {
            "name": "Dal Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Ragi Malt with Salt (1 Medium Glass)",
            "estCalories": 80
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Masala Omlete",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Orange Fresh Juice without Sugar",
            "estCalories": 75,
            "isSpecial": true
          },
          {
            "name": "Museli",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled White Chana Salad",
            "estCalories": 90,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Ridge Gourd Dal",
            "estCalories": 150
          },
          {
            "name": "Drumstick Brinjal Sambar",
            "estCalories": 80
          },
          {
            "name": "Pudina Rice",
            "estCalories": 180
          },
          {
            "name": "Guthi Vankaya Curry",
            "estCalories": 150
          },
          {
            "name": "Kala Chana Masala",
            "estCalories": 150
          },
          {
            "name": "Finger Fryums",
            "estCalories": 50
          },
          {
            "name": "Lemon Water + Sabja Seeds",
            "estCalories": 150
          },
          {
            "name": "Potlakaya Perugu Chutney",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Mothichoor Laddu",
            "estCalories": 160,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Lobia, Kidney Bean Chaat",
            "estCalories": 140
          },
          {
            "name": "Tomato and Onions",
            "estCalories": 25
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Fry",
            "estCalories": 150
          },
          {
            "name": "Beetroot Tomato Rasam",
            "estCalories": 150
          },
          {
            "name": "Veg Manchurian, Noodles, Tomato Sauce",
            "estCalories": 280
          },
          {
            "name": "Rajma Masala",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Black Grapes",
            "estCalories": 60
          },
          {
            "name": "Gongura Fresh Chutney",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Chicken Varuval/Fish Fry",
            "estCalories": 240,
            "diet": "non-veg",
            "isSpecial": true
          },
          {
            "name": "Paneer Tikka/Baby Corn Kothimeera Bullets",
            "estCalories": 210,
            "diet": "veg",
            "isSpecial": true
          },
          {
            "name": "Creamy Mushroom Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 4,
    "dayName": "Friday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Medu Vada (Big size 3pcs, if not 4pcs)",
            "estCalories": 240
          },
          {
            "name": "Vegetable Poha",
            "estCalories": 180
          },
          {
            "name": "Sambar",
            "estCalories": 150
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Boiled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Papaya Fresh Juice without Sugar",
            "estCalories": 70,
            "isSpecial": true
          },
          {
            "name": "Cornflakes",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Chick Peas Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Beetroot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Tadka",
            "estCalories": 150
          },
          {
            "name": "Andhra Charu",
            "estCalories": 45
          },
          {
            "name": "Jeera Rice",
            "estCalories": 180
          },
          {
            "name": "Raw Banana Fry",
            "estCalories": 150
          },
          {
            "name": "Turnip Spinach Curry (Punjabi Style)",
            "estCalories": 120
          },
          {
            "name": "Papad",
            "estCalories": 50
          },
          {
            "name": "Lassi",
            "estCalories": 150
          },
          {
            "name": "Beerakaya Chutney",
            "estCalories": 35
          },
          {
            "name": "Carrot Halwa",
            "estCalories": 160
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Russian Salad (80 g)",
            "estCalories": 130
          },
          {
            "name": "Masala Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal",
            "estCalories": 150
          },
          {
            "name": "Mix Veg Sambar",
            "estCalories": 80
          },
          {
            "name": "Hariyali Chicken Tikka Masala",
            "estCalories": 240,
            "diet": "non-veg"
          },
          {
            "name": "Hariyali Paneer Tikka Masala",
            "estCalories": 230,
            "diet": "veg"
          },
          {
            "name": "Amritsari Chole",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Pineapple Cut Fruit",
            "estCalories": 60
          },
          {
            "name": "Amla Pickle",
            "estCalories": 20
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Mix Veg Raagi Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 5,
    "dayName": "Saturday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Carrot Idly",
            "estCalories": 180
          },
          {
            "name": "Moong Dal Palak Tepla (Hand Made) 2 Pcs",
            "estCalories": 150
          },
          {
            "name": "Groundnut Chutney",
            "estCalories": 35
          },
          {
            "name": "Onion Tomato Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Ragi Malt with Salt (1 Medium Glass)",
            "estCalories": 80
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Scrambled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Mosambi Fresh Juice without Sugar",
            "estCalories": 65,
            "isSpecial": true
          },
          {
            "name": "Cornflakes",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Soya Bean Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Mudda Pappu",
            "estCalories": 150
          },
          {
            "name": "Pachi Pulusu",
            "estCalories": 150
          },
          {
            "name": "Pulihora (Tamarind Rice)",
            "estCalories": 180
          },
          {
            "name": "Cabbage Peas Stir Fry",
            "estCalories": 95
          },
          {
            "name": "Chole Curry",
            "estCalories": 150
          },
          {
            "name": "Papad",
            "estCalories": 50
          },
          {
            "name": "Majjiga Pulusu",
            "estCalories": 60
          },
          {
            "name": "Avakaya (Mango Pickle)",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Chocolate Cake (Egg Less)",
            "estCalories": 120,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Vada Pav 2 Pcs",
            "estCalories": 180
          },
          {
            "name": "Mint Sauce",
            "estCalories": 35
          },
          {
            "name": "Cold Badam Milk 150 ml",
            "estCalories": 150
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Maharani",
            "estCalories": 150
          },
          {
            "name": "Drumstick Sambar",
            "estCalories": 150
          },
          {
            "name": "Sweet Corn Fried Rice",
            "estCalories": 230
          },
          {
            "name": "Methi Lobia Masala",
            "estCalories": 160
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Fruit Custard with Apple, Pomegranate, Pineapple",
            "estCalories": 160
          },
          {
            "name": "Red Chilli Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Veg Manchow Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 6,
    "dayName": "Sunday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Shavige Bath",
            "estCalories": 180
          },
          {
            "name": "Aloo Paratha (2 Pcs Thin)",
            "estCalories": 260
          },
          {
            "name": "Mint Coriander Chutney",
            "estCalories": 35
          },
          {
            "name": "Thick Curd, Mango Pickle",
            "estCalories": 80
          },
          {
            "name": "White Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Egg Bhurji",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Apple Fresh Juice without Sugar",
            "estCalories": 75,
            "isSpecial": true
          },
          {
            "name": "Museli",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Ragi Malt",
            "estCalories": 80,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Makhani",
            "estCalories": 150
          },
          {
            "name": "Chicken Dum Biryani/Paneer Dum Biryani",
            "estCalories": 250
          },
          {
            "name": "Chicken Thick Gravy / Hyderabadi Mirchi Ka Salan",
            "estCalories": 180,
            "diet": "non-veg"
          },
          {
            "name": "Onion Raitha",
            "estCalories": 60
          },
          {
            "name": "Tomato Rasam",
            "estCalories": 150
          },
          {
            "name": "Fryums",
            "estCalories": 50
          },
          {
            "name": "Mint Lemon Jal Jeera Drink (200 ml)",
            "estCalories": 40
          },
          {
            "name": "Fresh Gongura Chutney",
            "estCalories": 35
          },
          {
            "name": "Vanilla Ice Cream (Not Frozen Dessert)",
            "estCalories": 160
          },
          {
            "name": "Gajar Ka Halwa",
            "estCalories": 180,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Dahi Papdi Chat",
            "estCalories": 180
          },
          {
            "name": "Onions",
            "estCalories": 150
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Pesara Pappu",
            "estCalories": 150
          },
          {
            "name": "Radish Sambar",
            "estCalories": 80
          },
          {
            "name": "Karam Dosa (2 Pcs Thin), Coconut Chutney",
            "estCalories": 230
          },
          {
            "name": "Dondakaya Fry",
            "estCalories": 150
          },
          {
            "name": "Drumstick Tomato Curry",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Papaya Cut Fruit",
            "estCalories": 150
          },
          {
            "name": "Tomato Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Lemon Coriander Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 7,
    "dayName": "Monday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Ghee + Veg Pongal",
            "estCalories": 35
          },
          {
            "name": "Bhature - 3 Pcs Big",
            "estCalories": 200
          },
          {
            "name": "Peanut Chutney, Sambar",
            "estCalories": 60
          },
          {
            "name": "Chole Curry",
            "estCalories": 150
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Masala Omlet",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Cold Badam Milk without Sugar",
            "estCalories": 120,
            "isSpecial": true
          },
          {
            "name": "Museli",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Red Beans Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Boiled Chana Salad with Onion & Tomato",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Palak Dal",
            "estCalories": 150
          },
          {
            "name": "Brinjal Sambar",
            "estCalories": 80
          },
          {
            "name": "Ghee Rice",
            "estCalories": 35
          },
          {
            "name": "French Beans Potato Fry",
            "estCalories": 120
          },
          {
            "name": "Ghobi Masala",
            "estCalories": 130
          },
          {
            "name": "Fryums",
            "estCalories": 50
          },
          {
            "name": "Butter Milk",
            "estCalories": 60
          },
          {
            "name": "Sorakaya Perugu Chutney, Ghee + Podi",
            "estCalories": 60
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Semiya Sabhudhana Kheer",
            "estCalories": 160
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "American Sweet Corn Salad",
            "estCalories": 110
          },
          {
            "name": "Lemon Sauce",
            "estCalories": 35
          },
          {
            "name": "Masala Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Methi Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Tadka",
            "estCalories": 150
          },
          {
            "name": "Jeera-Milagu Rasam",
            "estCalories": 45
          },
          {
            "name": "Bhagara Rice",
            "estCalories": 180
          },
          {
            "name": "Hyderabad Chicken Curry",
            "estCalories": 240,
            "diet": "non-veg"
          },
          {
            "name": "Kaju Paneer Curry",
            "estCalories": 250,
            "diet": "veg"
          },
          {
            "name": "Snake Gourd Poriyal",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Water Melon Cut Fruit",
            "estCalories": 50
          },
          {
            "name": "Gongura Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Butter Methi Naan",
            "estCalories": 200,
            "isSpecial": true
          },
          {
            "name": "Mix Veg Raagi Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 8,
    "dayName": "Tuesday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Onion Rava Bonda (Big size 3pcs, if not 4pcs)",
            "estCalories": 240
          },
          {
            "name": "Pav Bhaji",
            "estCalories": 150
          },
          {
            "name": "Coconut Chutney, Sambar",
            "estCalories": 80
          },
          {
            "name": "Mint Chutney",
            "estCalories": 35
          },
          {
            "name": "White Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Ragi Malt with Salt (1 Medium Glass)",
            "estCalories": 80
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Scrambled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Pomegranate Fresh Juice without Sugar",
            "estCalories": 70,
            "isSpecial": true
          },
          {
            "name": "Museli",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Mixed Beans Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Amaranthus Dal",
            "estCalories": 150
          },
          {
            "name": "Beetroot Tomato Rasam",
            "estCalories": 150
          },
          {
            "name": "Bisbele Bath",
            "estCalories": 180
          },
          {
            "name": "Kakarakaya (Bitter Gourd) Fry",
            "estCalories": 150
          },
          {
            "name": "Rajma Masala",
            "estCalories": 150
          },
          {
            "name": "Kara Boondi",
            "estCalories": 110
          },
          {
            "name": "Dahi Vada",
            "estCalories": 180
          },
          {
            "name": "Dosakaya Tomato Chutney",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Kalakand",
            "estCalories": 160,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Dahi Puri (8 Pcs)",
            "estCalories": 220
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Makhani",
            "estCalories": 150
          },
          {
            "name": "Kadamba Sambar",
            "estCalories": 80
          },
          {
            "name": "Mushroom Biryani",
            "estCalories": 250
          },
          {
            "name": "French Beans Coconut Poriyal",
            "estCalories": 100
          },
          {
            "name": "Dhaba Style Double Egg Curry",
            "estCalories": 240,
            "diet": "non-veg"
          },
          {
            "name": "Dhaba Style Paneer Bhurji",
            "estCalories": 220,
            "diet": "veg"
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Banana",
            "estCalories": 150
          },
          {
            "name": "Tomato Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Brocolli Soup",
            "estCalories": 65,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 9,
    "dayName": "Wednesday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Medu Vada (Big size 3pcs, if not 4pcs)",
            "estCalories": 240
          },
          {
            "name": "Mix Veg Suji Bun Dosa",
            "estCalories": 210
          },
          {
            "name": "Sambar",
            "estCalories": 150
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Boiled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Muskmelon Fresh Juice without Sugar",
            "estCalories": 60,
            "isSpecial": true
          },
          {
            "name": "Chocos",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Black Chana Salad",
            "estCalories": 90,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Palak Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Gongura (Sorrel Leaves) Dal",
            "estCalories": 150
          },
          {
            "name": "Rasam",
            "estCalories": 150
          },
          {
            "name": "Vegetable Dum Pulav",
            "estCalories": 250
          },
          {
            "name": "Andhra Chicken Fry",
            "estCalories": 150,
            "diet": "non-veg"
          },
          {
            "name": "Kaju Tomato Paneer Fry",
            "estCalories": 150
          },
          {
            "name": "Red Beans Curry",
            "estCalories": 150
          },
          {
            "name": "Triangular Fryums",
            "estCalories": 50
          },
          {
            "name": "Butter Milk",
            "estCalories": 60
          },
          {
            "name": "Coriander + Tomato Chutney",
            "estCalories": 35
          },
          {
            "name": "Gulab Jamun",
            "estCalories": 160
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Bandi Style Ragda Chat",
            "estCalories": 180
          },
          {
            "name": "Onion Small pieces",
            "estCalories": 150
          },
          {
            "name": "Ginger Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Tomato Dal",
            "estCalories": 150
          },
          {
            "name": "Drumstick Sambar",
            "estCalories": 150
          },
          {
            "name": "Sooji Upma, Coconut Chutney",
            "estCalories": 200
          },
          {
            "name": "Bottle Guard Tomato Stir Fry",
            "estCalories": 100
          },
          {
            "name": "Soya Chunks Masala",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Pine Apple Cut Fruit",
            "estCalories": 60
          },
          {
            "name": "Lemon Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Apple Cut Fruit",
            "estCalories": 60,
            "isSpecial": true
          },
          {
            "name": "Tomato Soup with Roasted Bread",
            "estCalories": 130,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 10,
    "dayName": "Thursday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Methi Poori (3 Pcs standard size)",
            "estCalories": 200
          },
          {
            "name": "Lemon Sevai",
            "estCalories": 150
          },
          {
            "name": "Aloo Mutter Curry",
            "estCalories": 150
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "White Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Masala Onion Omlet",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Grapes Fresh Juice without sugar",
            "estCalories": 75,
            "isSpecial": true
          },
          {
            "name": "Cornflakes",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Chickpeas Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Tadka",
            "estCalories": 150
          },
          {
            "name": "Drumstick Brinjal Sambar",
            "estCalories": 80
          },
          {
            "name": "Pudina Rice",
            "estCalories": 180
          },
          {
            "name": "Guthi Vankaya Curry",
            "estCalories": 150
          },
          {
            "name": "Ridge Gourd Fry",
            "estCalories": 150
          },
          {
            "name": "Finger Fryums",
            "estCalories": 50
          },
          {
            "name": "Lemon Water + Sabja Seeds",
            "estCalories": 150
          },
          {
            "name": "Potlakaya Perugu Chutney",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Rasamalai",
            "estCalories": 180,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Boiled Black Chana Sundal (Navaratri Style)",
            "estCalories": 140
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Fry",
            "estCalories": 150
          },
          {
            "name": "Beetroot Tomato Rasam",
            "estCalories": 150
          },
          {
            "name": "Veg Manchuria, Noodles, Tomato Sauce",
            "estCalories": 280
          },
          {
            "name": "Black Channa Curry",
            "estCalories": 160
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Banana",
            "estCalories": 150
          },
          {
            "name": "Gongura Fresh Chutney",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Chicken Tikka / Andhra Fish Fry",
            "estCalories": 240,
            "diet": "non-veg",
            "isSpecial": true
          },
          {
            "name": "Paneer Tikka",
            "estCalories": 210,
            "diet": "veg",
            "isSpecial": true
          },
          {
            "name": "Creamy Mushroom Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 11,
    "dayName": "Friday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Uggani + Mirchi Bajji",
            "estCalories": 150
          },
          {
            "name": "Vegetable Daliya Kitchidi",
            "estCalories": 150
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Mango Pickle",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Boiled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Pineapple Fresh Juice without sugar",
            "estCalories": 75,
            "isSpecial": true
          },
          {
            "name": "Museli",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Peanut Sundal",
            "estCalories": 150,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Beetroot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Tadka",
            "estCalories": 150
          },
          {
            "name": "Rasam",
            "estCalories": 150
          },
          {
            "name": "Jeera Rice",
            "estCalories": 180
          },
          {
            "name": "Raw Banana Fry",
            "estCalories": 150
          },
          {
            "name": "Red Rajma Masala",
            "estCalories": 160
          },
          {
            "name": "Papad",
            "estCalories": 50
          },
          {
            "name": "Butter Milk",
            "estCalories": 60
          },
          {
            "name": "Beerakaya Chutney",
            "estCalories": 35
          },
          {
            "name": "Moong Dal Payasam",
            "estCalories": 160
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Mysore Bonda 2 Pcs Std Size (Less Oily)",
            "estCalories": 180
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Lacha Paratha",
            "estCalories": 200
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Pesara Pappu",
            "estCalories": 150
          },
          {
            "name": "Mix Veg Sambar",
            "estCalories": 80
          },
          {
            "name": "Garlic Chicken Curry",
            "estCalories": 150,
            "diet": "non-veg"
          },
          {
            "name": "Paneer Tikka Masala",
            "estCalories": 230,
            "diet": "veg"
          },
          {
            "name": "Tomato Peas Capsicum Masala",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Muskmelon Cut Fruit",
            "estCalories": 150
          },
          {
            "name": "Mango Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Vegetable Minestrone Soup",
            "estCalories": 65,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 12,
    "dayName": "Saturday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Mix Veg Utappam - 2 Pcs Std Size",
            "estCalories": 150
          },
          {
            "name": "Vegetable Poha",
            "estCalories": 180
          },
          {
            "name": "Peanut Chutney",
            "estCalories": 35
          },
          {
            "name": "Tomato Chutney",
            "estCalories": 35
          },
          {
            "name": "White Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Boiled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Sapota Fresh Juice without sugar",
            "estCalories": 85,
            "isSpecial": true
          },
          {
            "name": "Chocos",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Sweet Potato Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Mudda Pappu",
            "estCalories": 150
          },
          {
            "name": "Pachi Pulusu",
            "estCalories": 150
          },
          {
            "name": "Lemon Rice",
            "estCalories": 210
          },
          {
            "name": "Potato Oil Fry (Dry Masala)",
            "estCalories": 170
          },
          {
            "name": "Chole Curry",
            "estCalories": 150
          },
          {
            "name": "Papad",
            "estCalories": 50
          },
          {
            "name": "Majiga Pulusu",
            "estCalories": 65
          },
          {
            "name": "Avakaya (Mango Pickle)",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Pooranam",
            "estCalories": 160,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Punugulu 8 Pcs Medium Size",
            "estCalories": 180
          },
          {
            "name": "Groundnut/Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Cold Badam Milk 150 ml",
            "estCalories": 150
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Maharani",
            "estCalories": 150
          },
          {
            "name": "Bendakaya (Bhindi) Pulusu",
            "estCalories": 150
          },
          {
            "name": "Vegetable Fried Rice, Gobhi Manchuria, Tomato Sauce",
            "estCalories": 320
          },
          {
            "name": "Cabbage Beans Poriyal",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Fruit Custard with Custard Apple",
            "estCalories": 160
          },
          {
            "name": "Red Chilli Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Red Lentil Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 13,
    "dayName": "Sunday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Shavige Bath",
            "estCalories": 180
          },
          {
            "name": "Paneer Paratha - 2 Pcs Thin",
            "estCalories": 200
          },
          {
            "name": "Peanut Chutney",
            "estCalories": 35
          },
          {
            "name": "Thick Curd, Mango Pickle",
            "estCalories": 80
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Egg Bhurji",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Apple Juice without Sugar",
            "estCalories": 75,
            "isSpecial": true
          },
          {
            "name": "Cornflakes",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Raagi Malt",
            "estCalories": 150,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Fry",
            "estCalories": 150
          },
          {
            "name": "Chicken Dum Biryani/Paneer Dum Biryani",
            "estCalories": 250
          },
          {
            "name": "Chicken Thick Gravy / Hyderabadi Mirchi Ka Salan",
            "estCalories": 180,
            "diet": "non-veg"
          },
          {
            "name": "Tomato Rasam",
            "estCalories": 150
          },
          {
            "name": "Onion Raitha",
            "estCalories": 60
          },
          {
            "name": "Triangular Fryums",
            "estCalories": 50
          },
          {
            "name": "Mint Lemon Jal Jeera Drink (200 ml)",
            "estCalories": 40
          },
          {
            "name": "Fresh Gongura Chutney",
            "estCalories": 35
          },
          {
            "name": "Vanilla Ice Cream (Not Frozen Dessert)",
            "estCalories": 160
          },
          {
            "name": "Gulab Jamun",
            "estCalories": 160,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Cup Cake (Egg Less) 2 Pcs",
            "estCalories": 180,
            "diet": "non-veg"
          },
          {
            "name": "Dahi Puri (8 Pcs)",
            "estCalories": 220
          },
          {
            "name": "Masala Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Pesara Pappu",
            "estCalories": 150
          },
          {
            "name": "Radish Sambar",
            "estCalories": 80
          },
          {
            "name": "Ragi Idly, Groundnut Chutney",
            "estCalories": 190
          },
          {
            "name": "Dondakaya Stir Fry",
            "estCalories": 150
          },
          {
            "name": "Vegetable Kurma Gravy",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Papaya Cut Fruit",
            "estCalories": 150
          },
          {
            "name": "Tomato Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Lemon Coriander Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 14,
    "dayName": "Monday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Vegetable Moong Dal Kitchidi",
            "estCalories": 180
          },
          {
            "name": "Bhature - 2 Pcs Big",
            "estCalories": 200
          },
          {
            "name": "Groundnut Chutney, Sambar",
            "estCalories": 60
          },
          {
            "name": "Chole Curry",
            "estCalories": 150
          },
          {
            "name": "White Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Boiled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Banana Milk Shake without Sugar",
            "estCalories": 120,
            "isSpecial": true
          },
          {
            "name": "Cornflakes",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Mixed Beans Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Boiled Chana Salad with Onion & Tomato",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Palak Dal",
            "estCalories": 150
          },
          {
            "name": "Brinjal Sambar",
            "estCalories": 80
          },
          {
            "name": "Tomato Rice",
            "estCalories": 180
          },
          {
            "name": "Pesara Punugulu Curry (Pakka Andhra Style)",
            "estCalories": 180
          },
          {
            "name": "Capsicum Tomato Masala",
            "estCalories": 150
          },
          {
            "name": "Fryums",
            "estCalories": 50
          },
          {
            "name": "Butter Milk",
            "estCalories": 60
          },
          {
            "name": "Sorakaya Perugu Chutney",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Jilebi",
            "estCalories": 160
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Dry Maggi (Non-Sticky)",
            "estCalories": 180
          },
          {
            "name": "Tomato Sauce",
            "estCalories": 35
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Methi Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Pesara Pappu",
            "estCalories": 150
          },
          {
            "name": "Andhra Charu",
            "estCalories": 45
          },
          {
            "name": "Bhagara Rice",
            "estCalories": 180
          },
          {
            "name": "Andhra Chicken Curry",
            "estCalories": 240,
            "diet": "non-veg"
          },
          {
            "name": "Paneer Butter Masala",
            "estCalories": 150,
            "diet": "veg"
          },
          {
            "name": "Ladies Finger Boiled Fry",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Water Melon Cut Fruit",
            "estCalories": 50
          },
          {
            "name": "Radish Fresh Chutney",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Butter Methi Naan",
            "estCalories": 200,
            "isSpecial": true
          },
          {
            "name": "Sweet Corn Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 15,
    "dayName": "Tuesday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Onion Dosa - 2 Pcs Std Size",
            "estCalories": 180
          },
          {
            "name": "Pav Bhaji",
            "estCalories": 150
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Mint Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Pomegranate Fresh Juice without Sugar",
            "estCalories": 70,
            "isSpecial": true
          },
          {
            "name": "Chocos",
            "estCalories": 150,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Chana Dal Punjabi",
            "estCalories": 160
          },
          {
            "name": "Beetroot Tomato Rasam",
            "estCalories": 150
          },
          {
            "name": "Bisbele Bath",
            "estCalories": 180
          },
          {
            "name": "Kakarakaya (Bitter Gourd) Fry",
            "estCalories": 150
          },
          {
            "name": "Rajma Masala",
            "estCalories": 150
          },
          {
            "name": "Kara Boondi",
            "estCalories": 110
          },
          {
            "name": "Dahi Vada",
            "estCalories": 180
          },
          {
            "name": "Dosakaya Tomato Chutney",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Makkan Peda",
            "estCalories": 180,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Aloo Samosa 1 Big Pc",
            "estCalories": 180
          },
          {
            "name": "Tomato Sauce, Salt Mirchi",
            "estCalories": 20
          },
          {
            "name": "Ginger Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Makhani",
            "estCalories": 150
          },
          {
            "name": "Kadamba Sambar",
            "estCalories": 80
          },
          {
            "name": "Mushroom Biryani",
            "estCalories": 250
          },
          {
            "name": "Aloo Mutter Curry",
            "estCalories": 150
          },
          {
            "name": "Dhaba Style Egg Bhurji",
            "estCalories": 170,
            "diet": "non-veg"
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Banana Fruit",
            "estCalories": 90
          },
          {
            "name": "Ginger Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Dhaba Style Double Egg Curry",
            "estCalories": 240,
            "diet": "non-veg",
            "isSpecial": true
          },
          {
            "name": "Dhaba Style Paneer Bhurji",
            "estCalories": 220,
            "diet": "veg",
            "isSpecial": true
          },
          {
            "name": "Brocolli Soup",
            "estCalories": 65,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 16,
    "dayName": "Wednesday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Pesarattu Thin 2 Pcs Std Size",
            "estCalories": 150
          },
          {
            "name": "Tomato Suji Upma",
            "estCalories": 180
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Ginger Chutney",
            "estCalories": 35
          },
          {
            "name": "White Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Ragi Malt with Salt (1 Medium Glass)",
            "estCalories": 80
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Egg Bhurji",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Pineapple Fresh Juice without Sugar",
            "estCalories": 75,
            "isSpecial": true
          },
          {
            "name": "Chocos",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Greek Yogurt Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Methi Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Amaranthus Dal",
            "estCalories": 150
          },
          {
            "name": "Pachi Pulusu",
            "estCalories": 150
          },
          {
            "name": "Bhagara Rice",
            "estCalories": 180
          },
          {
            "name": "Chicken Butter Masala",
            "estCalories": 260,
            "diet": "non-veg"
          },
          {
            "name": "Paneer Butter Masala",
            "estCalories": 150,
            "diet": "veg"
          },
          {
            "name": "Vegetable Jalfrezi",
            "estCalories": 150
          },
          {
            "name": "Papad",
            "estCalories": 50
          },
          {
            "name": "Butter Milk",
            "estCalories": 60
          },
          {
            "name": "Fresh Vegetable Chutney",
            "estCalories": 35
          },
          {
            "name": "Double ka Meeta",
            "estCalories": 220
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Bhelpuri",
            "estCalories": 180
          },
          {
            "name": "Ginger Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Tomato Dal",
            "estCalories": 150
          },
          {
            "name": "Garlic Rasam",
            "estCalories": 45
          },
          {
            "name": "Desi Masala Macroni Pasta, Tomato Sauce",
            "estCalories": 250
          },
          {
            "name": "Aloo Capsicum Fry",
            "estCalories": 140
          },
          {
            "name": "Soya Chunks Masala",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Muskmelon Cut Fruit",
            "estCalories": 150
          },
          {
            "name": "Lemon Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Tomato Soup with Roasted Bread",
            "estCalories": 130,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 17,
    "dayName": "Thursday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Palak Poori (3 pcs standard size)",
            "estCalories": 240
          },
          {
            "name": "Rice Rava Upma (Dry)",
            "estCalories": 180
          },
          {
            "name": "Chole Curry",
            "estCalories": 150
          },
          {
            "name": "Dal Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Ragi Malt with Salt (1 Medium Glass)",
            "estCalories": 80
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Masala Omlete",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Orange Fresh Juice without Sugar",
            "estCalories": 75,
            "isSpecial": true
          },
          {
            "name": "Museli",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled White Chana Salad",
            "estCalories": 90,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Ridge Gourd Dal",
            "estCalories": 150
          },
          {
            "name": "Drumstick Brinjal Sambar",
            "estCalories": 80
          },
          {
            "name": "Pudina Rice",
            "estCalories": 180
          },
          {
            "name": "Guthi Vankaya Curry",
            "estCalories": 150
          },
          {
            "name": "Kala Chana Masala",
            "estCalories": 150
          },
          {
            "name": "Finger Fryums",
            "estCalories": 50
          },
          {
            "name": "Lemon Water + Sabja Seeds",
            "estCalories": 150
          },
          {
            "name": "Potlakaya Perugu Chutney",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Mothichoor Laddu",
            "estCalories": 160,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Lobia, Kidney Bean Chaat",
            "estCalories": 140
          },
          {
            "name": "Tomato and Onions",
            "estCalories": 25
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Fry",
            "estCalories": 150
          },
          {
            "name": "Beetroot Tomato Rasam",
            "estCalories": 150
          },
          {
            "name": "Veg Manchurian, Noodles, Tomato Sauce",
            "estCalories": 280
          },
          {
            "name": "Rajma Masala",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Black Grapes",
            "estCalories": 60
          },
          {
            "name": "Gongura Fresh Chutney",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Chicken Varuval/Fish Fry",
            "estCalories": 240,
            "diet": "non-veg",
            "isSpecial": true
          },
          {
            "name": "Paneer Tikka/Baby Corn Kothimeera Bullets",
            "estCalories": 210,
            "diet": "veg",
            "isSpecial": true
          },
          {
            "name": "Creamy Mushroom Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 18,
    "dayName": "Friday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Medu Vada (Big size 3pcs, if not 4pcs)",
            "estCalories": 240
          },
          {
            "name": "Vegetable Poha",
            "estCalories": 180
          },
          {
            "name": "Sambar",
            "estCalories": 150
          },
          {
            "name": "Coconut Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Sprouts (1 small cup)",
            "estCalories": 40
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Boiled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Papaya Fresh Juice without Sugar",
            "estCalories": 70,
            "isSpecial": true
          },
          {
            "name": "Cornflakes",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Chick Peas Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Beetroot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Chapathi",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Tadka",
            "estCalories": 150
          },
          {
            "name": "Andhra Charu",
            "estCalories": 45
          },
          {
            "name": "Jeera Rice",
            "estCalories": 180
          },
          {
            "name": "Raw Banana Fry",
            "estCalories": 150
          },
          {
            "name": "Turnip Spinach Curry (Punjabi Style)",
            "estCalories": 120
          },
          {
            "name": "Papad",
            "estCalories": 50
          },
          {
            "name": "Lassi",
            "estCalories": 150
          },
          {
            "name": "Beerakaya Chutney",
            "estCalories": 35
          },
          {
            "name": "Carrot Halwa",
            "estCalories": 160
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Russian Salad (80 g)",
            "estCalories": 130
          },
          {
            "name": "Masala Tea/Coffee/Milk",
            "estCalories": 80
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Onions & Lemon Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal",
            "estCalories": 150
          },
          {
            "name": "Mix Veg Sambar",
            "estCalories": 80
          },
          {
            "name": "Hariyali Chicken Tikka Masala",
            "estCalories": 240,
            "diet": "non-veg"
          },
          {
            "name": "Hariyali Paneer Tikka Masala",
            "estCalories": 230,
            "diet": "veg"
          },
          {
            "name": "Amritsari Chole",
            "estCalories": 150
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Pineapple Cut Fruit",
            "estCalories": 60
          },
          {
            "name": "Amla Pickle",
            "estCalories": 20
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Mix Veg Raagi Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  },
  {
    "date": 19,
    "dayName": "Saturday",
    "meals": [
      {
        "slot": "breakfast",
        "items": [
          {
            "name": "Carrot Idly",
            "estCalories": 180
          },
          {
            "name": "Moong Dal Palak Tepla (Hand Made) 2 Pcs",
            "estCalories": 150
          },
          {
            "name": "Groundnut Chutney",
            "estCalories": 35
          },
          {
            "name": "Onion Tomato Chutney",
            "estCalories": 35
          },
          {
            "name": "Brown Bread+Butter+Jam",
            "estCalories": 130
          },
          {
            "name": "Ragi Malt with Salt (1 Medium Glass)",
            "estCalories": 80
          },
          {
            "name": "Tea/Coffee/Milk",
            "estCalories": 80
          },
          {
            "name": "Scrambled Egg",
            "estCalories": 120,
            "diet": "non-veg"
          },
          {
            "name": "Brown Bread+Peanut Butter+Jam",
            "estCalories": 130,
            "isSpecial": true
          },
          {
            "name": "Mosambi Fresh Juice without Sugar",
            "estCalories": 65,
            "isSpecial": true
          },
          {
            "name": "Cornflakes",
            "estCalories": 150,
            "isSpecial": true
          },
          {
            "name": "Boiled Soya Bean Salad",
            "estCalories": 40,
            "diet": "veg",
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "lunch",
        "items": [
          {
            "name": "Carrot & Cucumber Salad",
            "estCalories": 40
          },
          {
            "name": "Pulka",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Mudda Pappu",
            "estCalories": 150
          },
          {
            "name": "Pachi Pulusu",
            "estCalories": 150
          },
          {
            "name": "Pulihora (Tamarind Rice)",
            "estCalories": 180
          },
          {
            "name": "Cabbage Peas Stir Fry",
            "estCalories": 95
          },
          {
            "name": "Chole Curry",
            "estCalories": 150
          },
          {
            "name": "Papad",
            "estCalories": 50
          },
          {
            "name": "Majjiga Pulusu",
            "estCalories": 60
          },
          {
            "name": "Avakaya (Mango Pickle)",
            "estCalories": 35
          },
          {
            "name": "Ghee + Podi",
            "estCalories": 35
          },
          {
            "name": "Chocolate Cake (Egg Less)",
            "estCalories": 120,
            "isSpecial": true
          }
        ]
      },
      {
        "slot": "snacks",
        "items": [
          {
            "name": "Vada Pav 2 Pcs",
            "estCalories": 180
          },
          {
            "name": "Mint Sauce",
            "estCalories": 35
          },
          {
            "name": "Cold Badam Milk 150 ml",
            "estCalories": 150
          }
        ]
      },
      {
        "slot": "dinner",
        "items": [
          {
            "name": "Beetroot & Carrot Salad",
            "estCalories": 40
          },
          {
            "name": "Roti",
            "estCalories": 130
          },
          {
            "name": "White Rice",
            "estCalories": 180
          },
          {
            "name": "Dal Maharani",
            "estCalories": 150
          },
          {
            "name": "Drumstick Sambar",
            "estCalories": 150
          },
          {
            "name": "Sweet Corn Fried Rice",
            "estCalories": 230
          },
          {
            "name": "Methi Lobia Masala",
            "estCalories": 160
          },
          {
            "name": "Thick Curd",
            "estCalories": 60
          },
          {
            "name": "Fruit Custard with Apple, Pomegranate, Pineapple",
            "estCalories": 160
          },
          {
            "name": "Red Chilli Pickle",
            "estCalories": 35
          },
          {
            "name": "Milk + Coffee Powder",
            "estCalories": 80
          },
          {
            "name": "Veg Manchow Soup",
            "estCalories": 90,
            "isSpecial": true
          }
        ]
      }
    ]
  }
];
