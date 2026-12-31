# Roadmap

- [x] Liczba dostępnych ofert na kafelkach miast; kolejność malejąca i losowanie miast bez ofert — testy i podgląd sprawdzone
- [x] Paszport Najemcy: wektorowy PDF A4, imię i nazwisko właściciela, eksport i długa treść sprawdzone na danych testowych; publiczny i udostępniony zakres danych bez zmian
- [x] Porównanie nowego eksportu z przesłanym paszport-SS-CB02FE11.pdf: poprawiony format, ucięcia, stopka i rozmiar; brak tego paszportu w połączonej bazie, użyto kontrolowanych danych bez zapisu

- [x] Logowanie i rejestracja przez Google z obecnym profilem StaySafe — przyciski i rozpoczęcie logowania sprawdzone; pełne logowanie wymaga konta Google użytkownika

- [x] Osobne strony ogłoszeń dla wszystkich 51 miast z list rozwijanych
- [x] Przewijanie kart miast strzałkami w lewo i prawo

- [x] Zapis i odczyt odwiedzin przez serwer, bez podwójnego naliczania przy ponownym uruchomieniu efektu
- [ ] Potwierdzenie zapisu na rzeczywistym artykule — blokada: w podłączonej bazie brak artykułów bloga

- [x] Odznaka oceny „Oceniona przez Najemców!" zamiast „Nowość" dla ocenionych ofert
- [x] Zakładka „Sub-adminowie" — dodawanie adminów i nadawanie uprawnień istniejącym kontom
- [x] Wygasłe oferty promowane: odnowienie jako zwykłe (bez opłaty) lub jako promowane (nowa płatność)

- [x] Eksport CSV danych z każdej zakładki panelu admina
- [x] Auto-matching: każdy admin widzi wszystkie transakcje w systemie

- [x] Odnowione oferty trafiają na początek listy najnowszych na stronie głównej
- [x] Licznik wyświetleń artykułów na blogu
- [x] Wygodne menu użytkownika na telefonie (panel boczny zamiast pod-menu)
- [x] Zakładka „Blog" w górnym menu + usunięcie „Strefa najmu" ze stopki
- [x] Belka kosztów w ogłoszeniu: łączna kwota na złoto od lewej
- [x] Tłumaczenia EN/UK: zakładka "Korzyści", panel użytkownika (ustawienia), "Moje zapytania i dopasowania", "Nowe zapytanie"
- [x] Panel admina — konta użytkownik: liczba wystawionych ofert do wynajmu (kolumna "Oferty")
- [x] Automatyczny e-mail do Wynajmującego przy nowym zainteresowaniu Najemcy — przez własny Resend (noreply@staysafe.pl)
- [x] Link powrotu do listy artykułów na dole każdego artykułu (taki sam jak na górze)
- [x] Sekcja „City Connector" na /najem + strony SEO miast pod /najem/miasto/[miasto] z pustym stanem
- [x] Strony miast: złoty przycisk „Zobacz oferty", filtr rodzaju (mieszkanie/pokój/dom), bez promowanych na górze, 3 najnowsze oferty z całego serwisu pod listą
- [x] Artykuł bloga: u góry link do bloga + „Zobacz kolejny artykuł: [tytuł]", na dole link do bloga + „Zobacz także" z linkiem do poprzedniego artykułu
- [x] Mapa strony: data ostatniej modyfikacji 2026-11-12 przy wszystkich 51 stronach miast
- [x] Unikalne opisy 51 miast na podstronach /najem/miasto/$city (src/lib/city-descriptions.ts, render pod intro)

- [x] Prywatność paszportu: właściciel/admin; test właściciela, administratora i obcego użytkownika wykonany w bazie; podgląd administratora i gościa sprawdzony. Dotychczasowe świadome udostępnianie w czacie zachowane; nie sprawdzano nowego udostępnienia w rozmowie.

- [x] Jasny, ciepły wygląd całego serwisu (kolory, menu użytkownika, strona główna, karta paszportu, podstrony, generator umów, portfel) — sprawdzone w podglądzie; liczby „4.9/5” i „30 000” pominięte do czasu podania prawdziwych danych; emoji w generatorze umów zostały
- [x] Jasny PDF paszportu w tych samych kolorach co karta — pobrany i obejrzany na danych testowych
- [x] Nowa treść głównej sekcji strony głównej: Smart Match, trzy korzyści i przycisk do dopasowanych ofert
- [x] PDF paszportu na jednej stronie A4, ze zdjęciem użytkownika

- [x] Spójne powiadomienia i błędy formularzy — testy oraz komputer i telefon sprawdzone; przypomnienie paszportu przetestowane na datach testowych

- [x] Paszport najemcy StaySafe: nowy wniosek bez PESEL-u i dokumentów, karta i PDF z trzema belkami, punktacja 100 pkt — karta, PDF i formularz sprawdzone w podglądzie
- [x] Panel administratora paszportów (wagi z sumą 100, kolejka profili społecznościowych, wnioski o zmianę nazwiska, audyt punktów) — sprawdzone na koncie testowym
- [x] Wydany paszport zablokowany przed samodzielną zmianą; naprawione nadawanie numeru paszportu i zapis własnego profilu

- [x] Publiczne sprawdzanie paszportu bez ujawniania danych ani istnienia; dostęp rozmówcy tylko po zgodzie najemcy — testy ról w bazie i publiczne wywołanie w przeglądarce przeszły

- [x] Wyraźne wejście do silnika punktacji, bezpieczna edycja wag i progów — 49 testów przechodzi; panel administratora i odczyt weryfikatora sprawdzone, rzeczywistych wag nie zmieniano

- [x] Uproszczenie stron korzyści i paszportu oraz usunięcie nieaktualnych opisów dokumentów dochodowych i tożsamości — komputer, telefon i przełączanie PL/EN/UK sprawdzone
