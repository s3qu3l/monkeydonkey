# 🐒🫏 monkeydonkey

Wyszukiwarka najlepszych okazji w czasie rzeczywistym. Wpisujesz np. **Samsung Galaxy A26**, a monkeydonkey równolegle pobiera wyniki z Ceneo, Allegro, Media Expert, MediaMarkt, RTV Euro AGD, x-kom, Morele, Komputronika, Neonetu, Sferisu, AB FOTO i OleOle, filtruje akcesoria i sortuje od najtańszej oferty.

Frontend to czysty HTML/JS: zero buildów i zależności, działa na GitHub Pages.

## Jak to działa

```
GitHub Pages (index.html + app.js)  ──►  proxy CORS (Cloudflare Worker, darmowy)  ──►  strony sklepów
            ▲                                                                              │
            └──────────── HTML wyników ◄──────────────────────────────────────────────────┘
   parser w przeglądarce: JSON-LD → osadzony JSON (Next.js itp.) → heurystyka cen w DOM
```

Przeglądarka nie może pobierać stron innych domen (polityka CORS), a GitHub Pages nie uruchamia kodu serwerowego. Dlatego potrzebny jest malutki proxy. Cloudflare Workers jest darmowy (100 tys. zapytań dziennie) i wdraża się go w 2 minuty. Bez niego aplikacja próbuje publicznych proxy (corsproxy.io, allorigins, codetabs), ale te działają wolno i sklepy często je blokują.

## Wdrożenie

### 1. GitHub Pages
1. Utwórz repo `monkeydonkey` i wrzuć do niego wszystkie pliki z tego folderu (razem z `.nojekyll`).
2. Wejdź w **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`** i kliknij Save.
3. Po około minucie strona będzie pod adresem `https://<twój-login>.github.io/monkeydonkey/`.

### 2. Proxy (Cloudflare Worker)
1. Załóż darmowe konto na dash.cloudflare.com, potem **Workers & Pages → Create → Create Worker**.
2. Nazwij go `monkeydonkey`, kliknij **Deploy**, a potem **Edit code**.
3. Wklej zawartość pliku `worker/worker.js` i kliknij **Deploy**.
4. Skopiuj adres, np. `https://monkeydonkey.twoj-login.workers.dev`.
5. W aplikacji otwórz **⚙ Ustawienia**, wklej ten adres i zapisz. Proxy możesz też ustawić linkiem:
   `https://<login>.github.io/monkeydonkey/?proxy=https://monkeydonkey.twoj-login.workers.dev`

Opcjonalnie: w `worker.js` ustaw `ALLOWED_ORIGIN` na adres swojej strony, żeby tylko ona mogła korzystać z proxy.

## Funkcje
- równoległe zapytania do wszystkich sklepów, z wynikami spływającymi na żywo
- filtr dokładnych trafień (wszystkie słowa w nazwie), ukrywanie akcesoriów i podejrzanie tanich ofert, zakres cen
- podsumowanie: najtaniej, mediana, najdrożej i oszczędność względem mediany
- chipy sklepów: zielony (są wyniki), czerwony (błąd lub blokada, szczegóły po najechaniu); klik otwiera wyszukiwanie bezpośrednio w sklepie
- link z wynikiem do udostępnienia: `?q=samsung galaxy a26`
- 5-minutowy cache w przeglądarce i w Workerze

## Dodawanie i poprawianie sklepów
Wszystko jest w `stores.js`. Wystarczy dodać linię z adresem wyszukiwarki (`{q}` to zapytanie) oraz dopisać domenę do `ALLOWED` w `worker.js`.

## Ograniczenia
- **Allegro** chroni listing systemem anty-botowym (DataDome) i często odrzuca zapytania z serwerów. Ceny z Allegro i tak zwykle trafiają do wyników przez Ceneo. Stabilną alternatywą jest oficjalne Allegro REST API (wymaga rejestracji aplikacji).
- Część sklepów renderuje wyniki dopiero w JavaScripcie. Wtedy parser korzysta z danych osadzonych w HTML, a jeśli ich nie ma, chip zrobi się czerwony.
- Ceny są orientacyjne, więc przed zakupem zawsze sprawdź je w sklepie. Korzystaj z narzędzia rozsądnie i zgodnie z regulaminami sklepów.
