// =============================================================
// achievements.js – the 7 geographic regions and the badges
// =============================================================

// The 7 geographic regions of Turkey
const REGIONS = {
    "Marmara": ["Balıkesir", "Bilecik", "Bursa", "Çanakkale", "Edirne", "İstanbul", "Kırklareli", "Kocaeli", "Sakarya", "Tekirdağ", "Yalova"],
    "Ege": ["Afyon", "Aydın", "Denizli", "İzmir", "Kütahya", "Manisa", "Muğla", "Uşak"],
    "Akdeniz": ["Adana", "Antalya", "Burdur", "Hatay", "Isparta", "Kahramanmaraş", "Mersin", "Osmaniye"],
    "İç Anadolu": ["Aksaray", "Ankara", "Çankırı", "Eskişehir", "Karaman", "Kayseri", "Kırıkkale", "Kırşehir", "Konya", "Nevşehir", "Niğde", "Sivas", "Yozgat"],
    "Karadeniz": ["Amasya", "Artvin", "Bartın", "Bayburt", "Bolu", "Çorum", "Düzce", "Giresun", "Gümüşhane", "Karabük", "Kastamonu", "Ordu", "Rize", "Samsun", "Sinop", "Tokat", "Trabzon", "Zonguldak"],
    "Doğu Anadolu": ["Ağrı", "Ardahan", "Bingöl", "Bitlis", "Elazığ", "Erzincan", "Erzurum", "Hakkari", "Iğdır", "Kars", "Malatya", "Muş", "Tunceli", "Van"],
    "Güneydoğu Anadolu": ["Adıyaman", "Batman", "Diyarbakır", "Gaziantep", "Kilis", "Mardin", "Siirt", "Şanlıurfa", "Şırnak"]
};
const REGION_BONUS = 100;

function regionOf(province) {
    for (const region in REGIONS) {
        if (REGIONS[region].includes(province)) return region;
    }
    return null;
}

// Badges: id, picture text, name, how to get it
const BADGES = [
    { id: "perfect",  icon: "⭐", name: "Mükemmel Rota",   how: "Bir turu en kısa rotayla bitir." },
    { id: "dry",      icon: "☂️", name: "Su Geçirmez",     how: "Bir turu hiç ıslanmadan bitir." },
    { id: "dogfree",  icon: "🐕", name: "Köpek Fısıldayan", how: "5. ya da 6. turu köpeğe yakalanmadan bitir." },
    { id: "turkey",   icon: "🗺️", name: "Türkiye Turu",    how: "Bir oyunda 7 coğrafi bölgenin hepsine uğra." },
    { id: "ninelives", icon: "😺", name: "Dokuz Can",      how: "Oyunu 9 canla bitir." },
    { id: "nohint",   icon: "🧠", name: "İpucusuz",        how: "Oyunu ipucu almadan, bütün hedeflere ulaşarak bitir." },
    { id: "goat",     icon: "⛰️", name: "Dağ Keçisi",      how: "Bir oyunda 1500 m'den yüksek 5 ile zıpla." }
];

// CLOSURE: earned badges are kept private and saved in localStorage
function createAchievements(storageKey) {
    let earned = {};
    try { earned = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch (e) { earned = {}; }

    function save() {
        try { localStorage.setItem(storageKey, JSON.stringify(earned)); } catch (e) { /* storage blocked */ }
    }

    // returns the badges that are NEW this time
    function unlock(ids) {
        const fresh = [];
        ids.forEach(function (id) {
            if (!earned[id]) {
                earned[id] = new Date().toISOString().slice(0, 10);
                fresh.push(BADGES.find(function (b) { return b.id === id; }));
            }
        });
        if (fresh.length) save();
        return fresh;
    }

    function has(id) { return !!earned[id]; }

    function count() { return Object.keys(earned).length; }

    return { unlock, has, count };
}
