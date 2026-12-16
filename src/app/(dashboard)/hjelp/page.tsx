import type { Metadata } from "next"
import Link from "next/link"
import { PageHeader } from "@/components/layout/page-header"
import { env } from "@/lib/env"

export const metadata: Metadata = { title: "Hjelp" }

const SECTIONS = [
  { id: "kom-i-gang", title: "Kom i gang" },
  { id: "oversikt", title: "Oversikten" },
  { id: "nokkeltall", title: "Nøkkeltallene forklart" },
  { id: "app-sider", title: "Sidene for hver app" },
  { id: "perioder", title: "Perioder og sammenligning" },
  { id: "sporing", title: "Sporing av nettsteder" },
  { id: "klikk-hendelser", title: "Klikk og hendelser" },
  { id: "inntekter", title: "Inntekter" },
  { id: "polar", title: "Polar og abonnementer" },
  { id: "innsikt", title: "Beregninger og innsikt" },
  { id: "valuta", title: "Valuta og kurser" },
  { id: "rapporter", title: "PDF-rapporter" },
  { id: "personvern", title: "Personvern" },
  { id: "innstillinger", title: "Innstillinger" },
  { id: "feilsoking", title: "Feilsøking" },
]

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-8 rounded-xl border bg-card p-6 shadow-xs">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground [&_strong]:font-medium [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  )
}

function Term({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t py-3 first:border-t-0 first:pt-0 sm:grid-cols-[180px_1fr] sm:gap-4">
      <dt className="font-medium text-foreground">{name}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3.5 font-mono text-[12px] leading-relaxed text-foreground/90">{children}</pre>
  )
}

function C({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12px] text-foreground">{children}</code>
}

export default function HelpPage() {
  return (
    <>
      <PageHeader title="Hjelp" description="Alt du trenger å vite om MMP Board, fra sporing til rapporter." />

      <div className="grid items-start gap-8 lg:grid-cols-[200px_1fr]">
        <nav aria-label="Innhold" className="hidden lg:sticky lg:top-8 lg:block">
          <div className="mb-2 text-[11px] font-medium tracking-wider text-muted-foreground/70 uppercase">Innhold</div>
          <ul className="space-y-0.5">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block rounded-md px-2 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          <Section id="kom-i-gang" title="Kom i gang">
            <p>
              MMP Board samler trafikk, klikk, kilder og inntekter fra alle webappene dine på ett sted. Det er bare du som har tilgang.
            </p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                Gå til <Link href="/nettsteder" className="text-foreground underline underline-offset-4">Nettsteder og sporing</Link> og opprett ett nettsted for hver app.
              </li>
              <li>Kopier sporingskoden og lim den inn i <C>&lt;head&gt;</C> på alle sidene i appen.</li>
              <li>
                Legg inn inntekter under <Link href="/inntekter" className="text-foreground underline underline-offset-4">Inntekter</Link> etter hvert som de kommer.
              </li>
              <li>Følg med i Oversikten, og lag PDF-rapporter når du trenger dem.</li>
            </ol>
            <p>Tallene dukker opp i løpet av sekunder etter at de første besøkene er registrert.</p>
          </Section>

          <Section id="oversikt" title="Oversikten">
            <p>Oversikten viser alle appene samlet for perioden du har valgt øverst til høyre.</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li><strong>Nøkkeltallene</strong> øverst er summen for alle apper, med endring mot forrige periode.</li>
              <li><strong>Trafikk</strong> viser sidevisninger per dag, med én linje per app. Hold musen over grafen for å se tallene for en dag.</li>
              <li><strong>Inntekter</strong> viser hvordan inntektene vokser gjennom perioden (akkumulert), totalt og for abonnementer.</li>
              <li><strong>Appkortene</strong> viser hovedtallene for hver app. Klikk på et kort for å åpne appens egen side.</li>
              <li><strong>Inntekter per app</strong> sammenligner appene med hverandre.</li>
            </ul>
            <p>Hver app har sin egen farge, og fargen følger appen overalt i dashbordet.</p>
          </Section>

          <Section id="nokkeltall" title="Nøkkeltallene forklart">
            <dl>
              <Term name="Sidevisninger">Hvor mange ganger en side er lastet. Én person som ser fem sider, gir fem sidevisninger.</Term>
              <Term name="Unike besøkende">
                Hvor mange forskjellige personer (nettlesere) som har besøkt appen i perioden. Samme person teller én gang, uansett hvor mange dager de kommer tilbake.
              </Term>
              <Term name="Klikk">Klikk på knapper og lenker du har merket for sporing, pluss klikk på lenker til andre nettsteder.</Term>
              <Term name="Inntekter">Summen av alle inntektsposter med dato i perioden, omregnet til hovedvalutaen.</Term>
              <Term name="MRR (per måned)">
                Månedlig gjentakende inntekt (Monthly Recurring Revenue). Med Polar tilkoblet regnes den ut fra de faktiske abonnementene som betaler ved slutten av perioden, der årsabonnementer deles på 12. Manuelle abonnementsposter fra den siste måneden legges til. Uten Polar er det summen av abonnementsinntekter fra den siste måneden. Engangskjøp er aldri med.
              </Term>
              <Term name="Endring">
                Prosent opp eller ned sammenlignet med forrige periode av samme lengde. Grønt betyr økning, rødt betyr nedgang. «Ny» betyr at det ikke fantes tall i forrige periode.
              </Term>
            </dl>
          </Section>

          <Section id="app-sider" title="Sidene for hver app">
            <p>Velg en app i menyen til venstre eller klikk på et appkort for å se detaljene.</p>
            <dl>
              <Term name="Trafikk">Sidevisninger og unike besøkende per dag.</Term>
              <Term name="Mest besøkte sider">De ti sidene med flest visninger. Adresser vises uten parametere (alt etter <C>?</C> er fjernet).</Term>
              <Term name="Kilder">
                Hvor de besøkende kom fra, for eksempel google.com eller en lenke i et nyhetsbrev. <strong>Direkte / ukjent</strong> betyr at de skrev inn adressen selv, brukte et bokmerke, eller kom fra en app som ikke oppgir kilde. Bruker du <C>?utm_source=nyhetsbrev</C> i lenkene dine, vises «nyhetsbrev» som kilde.
              </Term>
              <Term name="Klikk og hendelser">De vanligste klikkene og egendefinerte hendelsene i appen.</Term>
              <Term name="Fordeling">Hvor stor del av inntektene som kommer fra abonnementer og fra engangskjøp.</Term>
              <Term name="Inntekter per plan">Inntektene fordelt på plannavnene du har brukt når du la inn postene.</Term>
              <Term name="PDF">Knappen øverst lager en trafikkrapport for appen og perioden du ser på.</Term>
            </dl>
          </Section>

          <Section id="perioder" title="Perioder og sammenligning">
            <p>
              Velg <strong>7 d</strong>, <strong>30 d</strong> eller <strong>90 d</strong> øverst til høyre for de siste 7, 30 eller 90 dagene, til og med i dag. Med <strong>Egendefinert</strong> velger du start- og sluttdato selv i kalenderen.
            </p>
            <p>
              Endringstallene sammenligner alltid med perioden rett før, med like mange dager. Velger du en hel kalendermåned, sammenlignes den med måneden før.
            </p>
            <p>Dagene regnes i tidssonen {env.timezone}, så en dag går fra midnatt til midnatt norsk tid.</p>
          </Section>

          <Section id="sporing" title="Sporing av nettsteder">
            <p>
              Under <Link href="/nettsteder" className="text-foreground underline underline-offset-4">Nettsteder og sporing</Link> oppretter du ett nettsted per app. Hvert nettsted får en egen <strong>nettstedsnøkkel</strong> (<C>site_key</C>) som forteller MMP Board hvilken app besøket hører til.
            </p>
            <p>Lim inn sporingskoden i <C>&lt;head&gt;</C> på alle sider. Den ser slik ut:</p>
            <Code>{`<script defer src="https://mmpboard.com/t.js" data-site="DIN_NETTSTEDSNØKKEL"></script>`}</Code>
            <p>
              Koden er liten og lastes uten å gjøre siden tregere. Den registrerer en sidevisning hver gang en side åpnes, også når brukeren navigerer inne i en app uten å laste siden på nytt (single page apps).
            </p>
            <p>
              <strong>Uten lagring:</strong> Som standard lagrer koden et tilfeldig nummer (<C>mmp_vid</C>) i nettleseren for å kjenne igjen gjentatte besøk. Legg til <C>data-storage=&quot;none&quot;</C> hvis ingenting skal lagres på enheten, for eksempel for å slippe samtykkebanner. Da kjennes besøkende igjen med en hash av IP og nettleser som byttes hver dag (selve IP-adressen lagres ikke), så samme person telles på nytt neste dag.
            </p>
            <Code>{`<script defer src="https://mmpboard.com/t.js" data-site="DIN_NETTSTEDSNØKKEL" data-storage="none"></script>`}</Code>
            <p>
              <strong>Lagringstid:</strong> Besøk, klikk og hendelser slettes automatisk når de er eldre enn 25 måneder. Inntektsdata slettes ikke.
            </p>
            <p>
              <strong>Domene:</strong> Fyller du ut domenet når du oppretter nettstedet, godtas bare besøk fra nettlesere på det domenet og underdomenene. Det hindrer andre i å sende falske tall med nøkkelen din. Lokal testing på <C>localhost</C> er alltid tillatt.
            </p>
            <p>
              <strong>Sletting:</strong> Sletter du et nettsted, slettes også alle besøk, klikk og inntektsposter som hører til det. Det kan ikke angres.
            </p>
          </Section>

          <Section id="klikk-hendelser" title="Klikk og hendelser">
            <p>
              <strong>Klikk:</strong> Legg til <C>data-mmp-click</C> på en knapp eller lenke for å telle klikk på den. Teksten du skriver blir navnet på klikket.
            </p>
            <Code>{`<button data-mmp-click="Start prøveperiode">Start prøveperiode</button>`}</Code>
            <p>Klikk på lenker som går til andre nettsteder blir talt automatisk.</p>
            <p>
              <strong>Egendefinerte hendelser:</strong> Bruk dem for ting som skjer i appen, for eksempel en fullført registrering eller et kjøp. Du kan sende med ekstra informasjon (metadata).
            </p>
            <Code>{`window.mmp("registrering_fullfort", { plan: "pro" })`}</Code>
            <p>
              <strong>Fra en server:</strong> Du kan også sende hendelser direkte til <C>POST /api/track</C>, for eksempel når en betaling er fullført på serveren:
            </p>
            <Code>{`curl -X POST https://mmpboard.com/api/track \\
  -H "Content-Type: application/json" \\
  -d '{"site_key":"DIN_NØKKEL","type":"custom","name":"faktura_betalt","path":"/betaling","metadata":{"belop":49}}'`}</Code>
            <dl>
              <Term name="site_key">Påkrevd. Nettstedsnøkkelen til appen.</Term>
              <Term name="type">Påkrevd. <C>pageview</C> (sidevisning), <C>click</C> (klikk) eller <C>custom</C> (egendefinert hendelse).</Term>
              <Term name="path">Siden hendelsen gjelder, for eksempel <C>/priser</C>.</Term>
              <Term name="referrer">Adressen besøkeren kom fra.</Term>
              <Term name="name">Navnet på hendelsen eller klikket.</Term>
              <Term name="metadata">Valgfri ekstra informasjon som JSON, opptil 4 KB.</Term>
            </dl>
          </Section>

          <Section id="inntekter" title="Inntekter">
            <p>
              MMP Board henter ikke inntekter automatisk. Du legger dem inn under <Link href="/inntekter" className="text-foreground underline underline-offset-4">Inntekter</Link>, for eksempel én gang i måneden når du har sett i Stripe eller banken.
            </p>
            <dl>
              <Term name="Nettsted">Appen inntekten hører til.</Term>
              <Term name="Beløp og valuta">Beløpet i valutaen du faktisk fikk betalt i. Det regnes om automatisk.</Term>
              <Term name="Type">
                <strong>Abonnement</strong> for faste, månedlige betalinger. Disse teller med i MRR. <strong>Engangskjøp</strong> for alt som betales én gang.
              </Term>
              <Term name="Plannavn">Valgfritt, for eksempel «Pro» eller «Team». Brukes til å fordele inntektene per plan.</Term>
              <Term name="Dato">Datoen betalingen gjelder. Det er datoen som avgjør hvilken periode posten havner i.</Term>
            </dl>
            <p>
              <strong>Tips for MRR:</strong> Legg inn abonnementene hver måned, enten som én post per plan (for eksempel «Pro: 1 200 €») eller én post per kunde. Har du årsabonnementer, legg inn månedsbeløpet (årsprisen delt på 12) hver måned.
            </p>
            <p>Feil post? Hold musen over raden i listen og klikk på søppelbøtta for å slette den.</p>
          </Section>

          <Section id="polar" title="Polar og abonnementer">
            <p>
              MMP Board henter produkter, abonnementer og ordre direkte fra Polar. Betalinger fra Polar dukker opp under Inntekter merket «Polar», og du slipper å føre dem inn for hånd.
            </p>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                I Polar: åpne <C>Settings</C>, bla ned til <C>Developers</C> og trykk «New Token». Gi det lesetilgang til <C>products:read</C>, <C>subscriptions:read</C> og <C>orders:read</C>.
              </li>
              <li>
                I Vercel: legg inn tokenet som <C>POLAR_ACCESS_TOKEN</C> (Production) og kjør en ny deploy. Har du flere Polar-organisasjoner, legg tokenene i <C>POLAR_ACCESS_TOKENS</C>, skilt med komma.
              </li>
              <li>
                I MMP Board: åpne <Link href="/nettsteder#polar" className="underline underline-offset-2">Nettsteder og sporing</Link>, trykk «Synk nå» og velg hvilken app hvert produkt hører til. Bare koblede produkter telles med.
              </li>
            </ol>
            <p>
              Etter det oppdateres dataene av seg selv. Det skjer i bakgrunnen når du åpner MMP Board og det er over en time siden sist, og i tillegg én gang i døgnet om natten.
            </p>
            <p>
              Refusjoner trekkes fra automatisk. Bruker du Polar sitt testmiljø, sett <C>POLAR_SERVER=sandbox</C>.
            </p>
          </Section>

          <Section id="innsikt" title="Beregninger og innsikt">
            <p>
              Abonnementstallene regnes ut i Python (mappen <C>mmp_analytics</C>), som kjører som egne funksjoner i Vercel. Panelet «Abonnementer» på oversikten og app-sidene viser:
            </p>
            <dl>
              <Term name="Betalende abonnenter">Abonnementer som er aktive og betaler ved slutten av perioden. Prøveperioder er ikke med.</Term>
              <Term name="Nye og avsluttet">Abonnementer som startet eller ble avsluttet i perioden, med hvor mye MRR de la til eller tok bort.</Term>
              <Term name="Churn per måned">Andelen betalende abonnenter som slutter, regnet om til en måned. Under 3–5 % regnes som bra for små SaaS-produkter.</Term>
              <Term name="ARPU">Gjennomsnittlig inntekt per betalende kunde per måned (MRR delt på antall abonnenter).</Term>
              <Term name="LTV">Hva en kunde er verdt i snitt over hele kundeforholdet: ARPU delt på månedlig churn.</Term>
              <Term name="Prøveperioder">Hvor mange som prøver nå, hvor mange som går ut de neste 7 dagene, og hvor stor andel av prøveperiodene som endte som betalende.</Term>
              <Term name="Mislykkede betalinger">Abonnementer der betalingen har feilet (past due). Polar prøver igjen, men det kan lønne seg å kontakte kunden.</Term>
              <Term name="Prognose">MRR de neste tre månedene, beregnet med en rett linje gjennom de siste seks månedene. Vises som stiplede søyler.</Term>
              <Term name="Innsikt">
                Automatiske funn: høy churn, varslede oppsigelser, vekst eller fall i trafikken per uke, og dager med uvanlig mye eller lite trafikk. Uvanlige dager finnes ved å sammenligne med samme ukedag, slik at vanlige helgedipper ikke slår ut.
              </Term>
            </dl>
          </Section>

          <Section id="valuta" title="Valuta og kurser">
            <p>
              Alle beløp regnes om til <strong>{env.baseCurrency}</strong>
              {env.secondaryCurrency ? (
                <>
                  , og <strong>{env.secondaryCurrency}</strong> vises i parentes ved siden av totalene
                </>
              ) : null}
              . Kursen er Den europeiske sentralbankens (ECB) offisielle dagskurs, og den oppdateres hver time. Kursen som brukes, står under inntektsgrafen.
            </p>
            <p>
              Omregningen bruker dagens kurs for alle poster, også eldre. Det gjør tallene enkle å sammenligne, men de kan avvike litt fra det som faktisk kom inn på kontoen.
            </p>
            <p>
              I listen over inntektsposter vises beløpet i valutaen du la det inn i, med omregnet beløp under (≈).
            </p>
          </Section>

          <Section id="rapporter" title="PDF-rapporter">
            <p>
              Under <Link href="/rapporter" className="text-foreground underline underline-offset-4">Rapporter</Link> kan du lage tre typer rapporter, for alle apper eller én app:
            </p>
            <dl>
              <Term name="Trafikkrapport">Sidevisninger, unike besøkende, klikk, trafikk over tid, mest besøkte sider og kilder.</Term>
              <Term name="Inntektsrapport">Inntekter, MRR, andel abonnement, inntekter over tid, per app og per plan.</Term>
              <Term name="Månedsrapport">Trafikk og inntekter for én hel kalendermåned, sammenlignet med måneden før.</Term>
            </dl>
            <p>
              <strong>Forhåndsvis</strong> åpner rapporten i en ny fane. <strong>Last ned PDF</strong> lagrer den på maskinen din.
            </p>
          </Section>

          <Section id="personvern" title="Personvern">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Sporingen bruker ingen informasjonskapsler (cookies).</li>
              <li>
                For å kjenne igjen unike besøkende lagres en tilfeldig ID i nettleserens lokale lagring. Den inneholder ingen personopplysninger.
              </li>
              <li>IP-adresser lagres aldri. Er lokal lagring blokkert, brukes en anonym kode som byttes ut hver dag.</li>
              <li>Kjente søkemotorroboter og automatiske besøk blir ikke telt.</li>
            </ul>
          </Section>

          <Section id="innstillinger" title="Innstillinger">
            <p>Innstillingene ligger i miljøvariablene i Vercel (Settings → Environment Variables). Etter en endring må du kjøre en ny deploy.</p>
            <dl>
              <Term name="ADMIN_EMAIL og ADMIN_PASSWORD">E-postadressen og passordet du logger inn med.</Term>
              <Term name="AUTH_SECRET">En lang, tilfeldig tekst som sikrer innloggingen. Endrer du den, blir du logget ut.</Term>
              <Term name="SUPABASE_*">Koblingen til databasen. Settes automatisk av Supabase-integrasjonen i Vercel.</Term>
              <Term name="POLAR_ACCESS_TOKEN">Tilgangen til Polar. Se avsnittet om Polar over.</Term>
              <Term name="CRON_SECRET">Valgfritt. Beskytter den nattlige synkroniseringen. Vercel sender den med automatisk.</Term>
              <Term name="BASE_CURRENCY">Hovedvalutaen alt regnes om til. Nå: {env.baseCurrency}.</Term>
              <Term name="SECONDARY_CURRENCY">Valutaen i parentes. Nå: {env.secondaryCurrency ?? "ingen"}. Sett til <C>none</C> for å skjule den.</Term>
              <Term name="FX_RATES">Valgfritt. Faste kurser i stedet for dagskurs, for eksempel <C>NOK=11.6,USD=1.05</C>.</Term>
              <Term name="APP_TIMEZONE">Tidssonen dagene regnes i. Nå: {env.timezone}.</Term>
            </dl>
          </Section>

          <Section id="feilsoking" title="Feilsøking">
            <dl>
              <Term name="Rød stripe om demomodus">
                Databasen er ikke koblet til, og ingenting blir lagret. Stripen viser hvilke Supabase-variabler appen faktisk finner. Slik retter du det:
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  <li>
                    Åpne prosjektet i Vercel, gå til <C>Settings → Environment Variables</C> og sjekk at <C>SUPABASE_URL</C> og <C>SUPABASE_SERVICE_ROLE_KEY</C> finnes (eller <C>SUPABASE_SECRET_KEY</C>). Bruker du Supabase-integrasjonen i Vercel, kan navnene ha et prefiks, for eksempel <C>STORAGE_SUPABASE_URL</C>. Det går også fint.
                  </li>
                  <li>
                    Sjekk at variablene gjelder for <C>Production</C>, ikke bare Preview eller Development.
                  </li>
                  <li>
                    Kjør en ny deploy etterpå (Deployments → Redeploy). Endringer i miljøvariabler blir ikke med før neste deploy.
                  </li>
                </ol>
                <p className="mt-2">
                  Verdiene finner du i Supabase under <C>Project Settings → API</C>: Project URL og nøkkelen merket service_role (eller secret).
                </p>
              </Term>
              <Term name="Ingen tall for en app">
                Sjekk at sporingskoden ligger på siden, at nettstedsnøkkelen er riktig, og at domenet på nettstedet stemmer med adressen appen kjører på. Åpne appen og se etter <C>/api/track</C> i nettverksfanen i utviklerverktøyene.
              </Term>
              <Term name="«Opprinnelsen er ikke tillatt»">Domenet du har oppgitt for nettstedet stemmer ikke med domenet appen kjører på. Rett domenet, eller la feltet stå tomt.</Term>
              <Term name="Litt færre besøkende enn i andre verktøy">
                Annonseblokkere og nettlesere med streng sporingsbeskyttelse kan stoppe sporingen. Det gjelder alle analyseverktøy.
              </Term>
              <Term name="Inntekter mangler">Sjekk at datoen på posten ligger innenfor perioden du ser på.</Term>
            </dl>
          </Section>
        </div>
      </div>
    </>
  )
}
