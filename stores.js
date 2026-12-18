// monkeydonkey – lista sklepów.
// {q} zostanie zastąpione zapytaniem (encodeURIComponent), {q+} – zapytaniem ze spacjami jako "+".
// Jeśli sklep zmieni adres wyszukiwarki, popraw tylko pole "search".
window.MD_STORES = [
  { id: "ceneo",      name: "Ceneo (porównywarka)", color: "#ff6a00", search: "https://www.ceneo.pl/;szukaj-{q+};0112-0.htm" },
  { id: "allegro",    name: "Allegro",       color: "#ff5a00", search: "https://allegro.pl/listing?string={q}&order=p" },
  { id: "mediaexpert",name: "Media Expert",  color: "#e30613", search: "https://www.mediaexpert.pl/search?query%5Bquerystring%5D={q}" },
  { id: "mediamarkt", name: "MediaMarkt",    color: "#df0000", search: "https://mediamarkt.pl/pl/search.html?query={q}" },
  { id: "euro",       name: "RTV Euro AGD",  color: "#0a6ebd", search: "https://www.euro.com.pl/search.bhtml?keyword={q}" },
  { id: "xkom",       name: "x-kom",         color: "#2b2b2b", search: "https://www.x-kom.pl/szukaj?q={q}&sort_by=price_asc" },
  { id: "morele",     name: "Morele",        color: "#e2001a", search: "https://www.morele.net/wyszukiwarka/?q={q}" },
  { id: "komputronik",name: "Komputronik",   color: "#004b93", search: "https://www.komputronik.pl/search/category/1?query={q}" },
  { id: "neonet",     name: "Neonet",        color: "#e4002b", search: "https://www.neonet.pl/search.html?query={q}" },
  { id: "sferis",     name: "Sferis",        color: "#00a0df", search: "https://www.sferis.pl/szukaj?q={q}" },
  { id: "abfoto",     name: "AB FOTO",       color: "#1d1d1b", search: "https://www.abfoto.pl/szukaj?query={q}" },
  { id: "oleole",     name: "OleOle",        color: "#f39200", search: "https://www.oleole.pl/search.bhtml?keyword={q}" },
];
