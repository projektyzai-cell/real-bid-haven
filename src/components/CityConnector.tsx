import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { Button } from "@/components/ui/button";
import { CITIES, CITY_SLUGS } from "@/lib/cities";
import { supabase } from "@/integrations/supabase/client";
import { orderCitySlugs, shuffleCitySlugs } from "@/lib/city-offers";

/** Count only active, unexpired listings, exactly as on the city pages. */
export function CityConnector() {
  const [emptyCityOrder, setEmptyCityOrder] = useState(() => [...CITY_SLUGS]);
  const [carouselRef, carousel] = useEmblaCarousel({ loop: true, align: "start", slidesToScroll: 1 });
  const { data: counts, isError } = useQuery({
    queryKey: ["city-available-offer-counts"],
    staleTime: 60_000,
    queryFn: async ({ signal }): Promise<Record<string, number>> => {
      const now = new Date().toISOString();
      const entries = await Promise.all(CITY_SLUGS.map(async (slug) => {
        // Database count requests avoid row limits and downloading listing details.
        const { count, error } = await supabase
          .from("rental_listings")
          .select("id", { count: "exact", head: true })
          .eq("status", "active")
          .ilike("city", CITIES[slug]!.name)
          .gt("expires_at", now)
          .abortSignal(signal);
        if (error) throw error;
        if (count === null) throw new Error("Nie udało się pobrać liczby ofert.");
        return [slug, count] as const;
      }));
      return Object.fromEntries(entries);
    },
  });
  const slugs = useMemo(
    () => counts ? orderCitySlugs(CITY_SLUGS, counts, emptyCityOrder) : CITY_SLUGS,
    [counts, emptyCityOrder],
  );

  useEffect(() => {
    setEmptyCityOrder(shuffleCitySlugs(CITY_SLUGS));
  }, []);

  useEffect(() => {
    // Keep the highest-count city in view when counts change the slide order.
    carousel?.scrollTo(0, true);
  }, [carousel, slugs]);

  return (
    <section aria-label="Miasta z ofertami najmu" className="container mx-auto px-4 py-12">
      <h2 className="mb-6 text-xl font-bold sm:text-2xl">
        Znajdź bezpieczne mieszkanie w swoim mieście
      </h2>
      <div className="relative px-9 sm:px-12">
        <Button type="button" size="icon" variant="outline" aria-label="Poprzednie miasta" title="Poprzednie miasta" onClick={() => carousel?.scrollPrev()} className="absolute left-0 top-1/2 z-10 -translate-y-1/2 rounded-full border-gold/50 text-gold hover:bg-gold hover:text-gold-foreground">
          <ChevronLeft />
        </Button>
        <div ref={carouselRef} className="overflow-hidden">
          <div className="-ml-4 flex touch-pan-y">
        {slugs.map((slug) => {
          const city = CITIES[slug];
          return <div key={slug} className="min-w-0 shrink-0 grow-0 basis-full pl-4 sm:basis-1/2 lg:basis-1/4">
          <Link
            to="/najem/miasto/$city"
            params={{ city: city.slug }}
            className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-colors hover:border-gold/50"
          >
            <div className="relative aspect-[4/3] overflow-hidden">
              <img
                src={city.image}
                alt={city.image === CITIES.bialystok.image ? "Zabudowa mieszkaniowa — zdjęcie ilustracyjne" : city.cardTitle}
                loading="lazy"
                width={1024}
                height={768}
                className="h-full w-full object-cover transition duration-300 motion-safe:group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
            </div>
            <div className="flex flex-1 flex-col items-start gap-2 p-4">
              <h3 className="min-h-16 break-words font-semibold leading-snug">{city.cardTitle}</h3>
              <p className="text-sm font-semibold text-gold" data-testid="city-offer-count">
                {counts
                  ? <>Dostępne oferty: <span className="tabular-nums">{counts[slug] ?? 0}</span></>
                  : isError ? "Liczba ofert chwilowo niedostępna" : "Sprawdzamy liczbę ofert…"}
              </p>
              <p className="text-xs text-muted-foreground">
                Sprawdzone oferty dla zweryfikowanych najemców
              </p>
              <span className="mt-auto inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition group-hover:brightness-110">
                Zobacz oferty <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
          </div>;
        })}
          </div>
        </div>
        <Button type="button" size="icon" variant="outline" aria-label="Następne miasta" title="Następne miasta" onClick={() => carousel?.scrollNext()} className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full border-gold/50 text-gold hover:bg-gold hover:text-gold-foreground">
          <ChevronRight />
        </Button>
      </div>
    </section>
  );
}
