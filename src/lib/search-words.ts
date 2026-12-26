import { toLatinDigits } from "./validation";

/** The same groups as private.search_groups, which widen a search over real listings. A database test keeps the two alike. */
export const SEARCH_GROUPS = [
  ["iphone", "ايفون"],
  ["samsung", "سامسونج"],
  ["galaxy", "جالكسي", "قالكسي"],
  ["macbook", "ماكبوك"],
  ["laptop", "لابتوب"],
  ["phone", "mobile", "جوال", "هاتف", "تلفون", "موبايل"],
  ["computer", "pc", "كمبيوتر"],
  ["playstation", "بلايستيشن", "سوني"],
  ["gaming", "العاب", "قيمنق", "جيمنج"],
  ["camera", "كاميرا"],
  ["tv", "television", "تلفزيون"],
  ["tablet", "ipad", "ايباد", "تابلت"],
  ["headphones", "سماعه", "سماعات"],
  ["car", "cars", "سياره", "سيارات"],
  ["suv", "جيب"],
  ["chevrolet", "chevy", "شفروليه", "شيفروليه"],
  ["tahoe", "تاهو"],
  ["toyota", "تويوتا"],
  ["land", "cruiser", "لاندكروزر", "لاند"],
  ["mercedes", "مرسيدس"],
  ["bmw", "بي ام"],
  ["nissan", "نيسان"],
  ["patrol", "باترول"],
  ["lexus", "لكزس"],
  ["ford", "فورد"],
  ["honda", "هوندا"],
  ["gmc", "جمس"],
  ["motorcycle", "دراجه ناريه"],
  ["sofa", "couch", "كنب", "كنبه", "صوفا"],
  ["table", "طاوله"],
  ["chair", "chairs", "كرسي", "كراسي"],
  ["bed", "سرير"],
  ["bedroom", "نوم"],
  ["wardrobe", "closet", "كبت", "خزانه"],
  ["furniture", "اثاث"],
  ["carpet", "rug", "سجاد"],
  ["fridge", "refrigerator", "ثلاجه"],
  ["washing", "washer", "غساله"],
  ["oven", "فرن"],
  ["apartment", "flat", "شقه"],
  ["house", "villa", "منزل", "بيت", "فيلا"],
  ["office", "مكتب"],
  ["rent", "ايجار", "للايجار"],
  ["sale", "للبيع"],
  ["watch", "ساعه"],
  ["bag", "handbag", "حقيبه", "شنطه"],
  ["shoes", "sneakers", "حذاء", "جوتي", "نعال"],
  ["dress", "فستان"],
  ["perfume", "عطر"],
  ["baby", "kids", "child", "children", "طفل", "اطفال"],
  ["stroller", "عربه", "عربانه"],
  ["crib", "سرير"],
  ["toys", "toy", "لعبه", "العاب"],
  ["bicycle", "bike", "دراجه", "سيكل", "قاري"],
  ["treadmill", "مشي", "سير"],
  ["weights", "dumbbells", "اوزان", "دمبل"],
  ["sport", "sports", "رياضه", "رياضي"],
  ["coffee", "قهوه"],
  ["camping", "تخييم", "مخيم"],
  ["tent", "خيمه"],
  ["tools", "tool", "ادوات", "عده"],
  ["book", "books", "كتاب", "كتب"],
  ["leather", "جلد"],
  ["wood", "wooden", "خشب", "خشبي"],
  ["black", "اسود"],
  ["white", "ابيض"],
  ["used", "مستعمل"],
  ["new", "جديد"],
];

/** The same spelling rules as normalize_ar in the database. */
export const normalize = (text: string) => toLatinDigits(text).toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/[ىئ]/g, "ي").replace(/ؤ/g, "و");

/** The rules of search_page: each word, or one that means the same, is in the text, or the word itself is in a category or area name. */
export function matchesSearch(query: string, text: string, places: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean).map((word) => (word.length > 4 ? word.replace(/^ال/, "") : word)).slice(0, 8);
  const [inText, inPlaces] = [normalize(text), normalize(places)];
  return words.every((word) => [word, ...SEARCH_GROUPS.filter((group) => group.includes(word)).flat()].some((form) => inText.includes(form))
    || (word.length > 2 && inPlaces.includes(word)));
}
