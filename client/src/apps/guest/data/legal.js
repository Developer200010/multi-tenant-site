// Legal texts (EN / IT). Draft templates: have them reviewed by a lawyer before going live.
// When you change a text, bump the version in server/src/config/legal.js so consent is re-tracked.

const COMPANY = 'Domia S.r.l.';
const EMAIL = 'legal@domia.app';
const PRIVACY_EMAIL = 'privacy@domia.app';

export const LEGAL = {
  terms: {
    en: {
      title: 'Terms of Service',
      intro: `These Terms govern your use of Domia, the direct-booking and AI concierge platform operated by ${COMPANY} (“Domia”, “we”). By creating an account or using the platform you agree to them. Please read them carefully.`,
      sections: [
        { id: 'about', h: 'About Domia', p: [
          'Domia provides independent accommodation providers in Italy (B&Bs, guesthouses, holiday homes and small hotels — “Owners”) with software to publish their property, take direct bookings and talk to guests. Travellers (“Guests”) use Domia to discover properties and book directly with the Owner.',
          'Domia is a technology provider. Unless stated otherwise, the accommodation contract is concluded between the Guest and the Owner, not with Domia.',
        ] },
        { id: 'accounts', h: 'Accounts and eligibility', list: [
          'You must be at least 18 years old and able to enter into a binding contract.',
          'The information you give us (name, email, phone number, property details) must be accurate and kept up to date. Each email address and phone number can be linked to only one account.',
          'You are responsible for keeping your password confidential and for all activity on your account. Tell us immediately at ' + EMAIL + ' if you suspect unauthorised access.',
          'One Owner account manages one property. Business accounts must be opened by a person authorised to act for the business.',
        ] },
        { id: 'owners', h: 'Terms for Owners', list: [
          'Review and approval: new Owner accounts are reviewed by Domia before the dashboard is unlocked. We may refuse or suspend an account that does not meet our quality, legal or safety standards; if we refuse an application after payment, the first payment is refunded.',
          'Subscriptions: plans are billed in advance, monthly or yearly, and renew automatically until cancelled. Prices are shown including VAT where applicable. You can cancel at any time from Plan & billing; access continues until the end of the paid period. Fees already paid are not refundable except where required by law.',
          'Listing accuracy: you are solely responsible for your listing — descriptions, photos, prices, availability, taxes (including tourist tax), licences (e.g. CIN/CIR codes) and compliance with local regulations, including guest registration with the authorities (Alloggiati Web).',
          'Guests and bookings: you must honour confirmed bookings at the published price and conditions, and apply the cancellation policy shown to the Guest.',
          'Plan limits: features and the number of rooms depend on your plan. Downgrading may hide content that exceeds the new limits.',
        ] },
        { id: 'guests', h: 'Terms for Guests', list: [
          'When you book, you contract directly with the Owner. The Owner’s house rules, cancellation policy, check-in times and prices shown at the moment of booking apply.',
          'Payments made through the platform are processed by our payment provider on behalf of the Owner. Taxes collected locally (such as the tourist tax) may be payable at the property.',
          'Complaints about a stay should first be raised with the Owner. If you cannot resolve them, contact us and we will try to help.',
        ] },
        { id: 'ai', h: 'AI concierge', p: [
          'Some plans include an AI assistant that answers Guest questions using information supplied by the Owner. Answers are generated automatically and may occasionally be incomplete or wrong. Owners remain responsible for the information they provide and should review important conversations. The assistant does not make binding commitments on behalf of the Owner unless the Owner confirms them.',
        ] },
        { id: 'use', h: 'Acceptable use', p: ['You must not:'], list: [
          'publish false, misleading, discriminatory or unlawful content, or content you do not have the rights to;',
          'use Domia to send spam, collect other users’ data, or contact Guests for purposes unrelated to their booking;',
          'attempt to bypass security, overload the service, scrape it or reverse-engineer it;',
          'impersonate another person or business.',
        ] },
        { id: 'content', h: 'Your content and our intellectual property', p: [
          'You keep ownership of the content you upload (texts, photos). You grant Domia a non-exclusive, worldwide, royalty-free licence to host, display, adapt (e.g. resize or translate) and promote that content for the purpose of operating the platform, for as long as it is published.',
          'The Domia software, brand and design are owned by Domia and protected by intellectual property laws. Nothing in these Terms transfers them to you.',
        ] },
        { id: 'liability', h: 'Liability', p: [
          'Domia is provided “as is”. We work to keep it available and secure but do not guarantee uninterrupted operation. To the extent permitted by law, Domia is not liable for indirect or consequential losses, lost profits or for the conduct of Owners and Guests. For Owners, our total liability in any 12-month period is limited to the subscription fees paid in that period.',
          'Nothing in these Terms limits liability that cannot be limited by law, including for wilful misconduct or gross negligence, or the rights of consumers under the Italian Consumer Code (D.Lgs. 206/2005).',
        ] },
        { id: 'termination', h: 'Suspension and termination', p: [
          'You can close your account at any time by contacting us. We may suspend or close an account that breaches these Terms, the law, or puts other users at risk. Where reasonable we will tell you why and give you the chance to respond.',
        ] },
        { id: 'law', h: 'Governing law', p: [
          'These Terms are governed by Italian law. For Owners acting as businesses, the courts of Milan have exclusive jurisdiction. Consumers may bring proceedings in the courts of their place of residence and may also use the EU Online Dispute Resolution platform.',
        ] },
        { id: 'changes', h: 'Changes to these Terms', p: [
          'We may update these Terms. If the changes are material we will notify you by email or in the app at least 15 days before they take effect, and may ask you to accept the new version. The version number and date at the top of this page show which version is in force.',
        ] },
        { id: 'contact', h: 'Contact', p: [`${COMPANY} — ${EMAIL}`] },
      ],
    },
    it: {
      title: 'Termini di servizio',
      intro: `I presenti Termini regolano l’uso di Domia, la piattaforma di prenotazione diretta e concierge AI gestita da ${COMPANY} (“Domia”, “noi”). Creando un account o utilizzando la piattaforma li accetti. Ti invitiamo a leggerli con attenzione.`,
      sections: [
        { id: 'about', h: 'Chi è Domia', p: [
          'Domia fornisce alle strutture ricettive indipendenti in Italia (B&B, affittacamere, case vacanza e piccoli hotel — “Host”) un software per pubblicare la struttura, ricevere prenotazioni dirette e comunicare con gli ospiti. I viaggiatori (“Ospiti”) usano Domia per scoprire le strutture e prenotare direttamente con l’Host.',
          'Domia è un fornitore di tecnologia. Salvo diversa indicazione, il contratto di alloggio è concluso tra l’Ospite e l’Host, non con Domia.',
        ] },
        { id: 'accounts', h: 'Account e requisiti', list: [
          'Devi avere almeno 18 anni ed essere in grado di concludere un contratto vincolante.',
          'Le informazioni fornite (nome, email, numero di telefono, dati della struttura) devono essere corrette e aggiornate. Ogni indirizzo email e numero di telefono può essere associato a un solo account.',
          'Sei responsabile della riservatezza della password e di tutte le attività svolte con il tuo account. Avvisaci subito a ' + EMAIL + ' se sospetti un accesso non autorizzato.',
          'Un account Host gestisce una struttura. Gli account aziendali devono essere aperti da una persona autorizzata ad agire per l’azienda.',
        ] },
        { id: 'owners', h: 'Condizioni per gli Host', list: [
          'Verifica e approvazione: i nuovi account Host vengono verificati da Domia prima di sbloccare la dashboard. Possiamo rifiutare o sospendere un account che non rispetta i nostri standard di qualità, legalità o sicurezza; in caso di rifiuto dopo il pagamento, il primo pagamento viene rimborsato.',
          'Abbonamenti: i piani sono fatturati in anticipo, mensilmente o annualmente, e si rinnovano automaticamente fino alla disdetta. I prezzi sono IVA inclusa ove applicabile. Puoi disdire in qualsiasi momento da Piano e fatturazione; l’accesso resta attivo fino alla fine del periodo pagato. Gli importi già pagati non sono rimborsabili salvo quanto previsto dalla legge.',
          'Correttezza dell’annuncio: sei l’unico responsabile del tuo annuncio — descrizioni, foto, prezzi, disponibilità, imposte (inclusa l’imposta di soggiorno), autorizzazioni (es. codici CIN/CIR) e rispetto delle norme locali, compresa la comunicazione degli ospiti alle autorità (Alloggiati Web).',
          'Ospiti e prenotazioni: devi onorare le prenotazioni confermate al prezzo e alle condizioni pubblicate e applicare la politica di cancellazione mostrata all’Ospite.',
          'Limiti del piano: funzioni e numero di camere dipendono dal piano. Passando a un piano inferiore, i contenuti oltre i nuovi limiti potrebbero essere nascosti.',
        ] },
        { id: 'guests', h: 'Condizioni per gli Ospiti', list: [
          'Quando prenoti, il contratto è concluso direttamente con l’Host. Si applicano il regolamento della casa, la politica di cancellazione, gli orari di check-in e i prezzi mostrati al momento della prenotazione.',
          'I pagamenti effettuati tramite la piattaforma sono elaborati dal nostro fornitore di pagamenti per conto dell’Host. Le imposte locali (come l’imposta di soggiorno) possono essere pagate in struttura.',
          'Eventuali reclami sul soggiorno vanno rivolti prima all’Host. Se non riesci a risolverli, contattaci e cercheremo di aiutarti.',
        ] },
        { id: 'ai', h: 'Concierge AI', p: [
          'Alcuni piani includono un assistente AI che risponde alle domande degli Ospiti usando le informazioni fornite dall’Host. Le risposte sono generate automaticamente e possono talvolta essere incomplete o errate. L’Host resta responsabile delle informazioni fornite e dovrebbe verificare le conversazioni importanti. L’assistente non assume impegni vincolanti per conto dell’Host se non confermati dall’Host stesso.',
        ] },
        { id: 'use', h: 'Uso consentito', p: ['Non è consentito:'], list: [
          'pubblicare contenuti falsi, ingannevoli, discriminatori o illeciti, o contenuti di cui non detieni i diritti;',
          'usare Domia per inviare spam, raccogliere dati di altri utenti o contattare gli Ospiti per finalità estranee alla prenotazione;',
          'tentare di aggirare la sicurezza, sovraccaricare il servizio, estrarne dati in modo automatizzato o decodificarlo;',
          'impersonare un’altra persona o azienda.',
        ] },
        { id: 'content', h: 'I tuoi contenuti e la nostra proprietà intellettuale', p: [
          'I contenuti che carichi (testi, foto) restano tuoi. Concedi a Domia una licenza non esclusiva, mondiale e gratuita per ospitarli, mostrarli, adattarli (es. ridimensionarli o tradurli) e promuoverli al fine di gestire la piattaforma, per tutto il tempo in cui sono pubblicati.',
          'Il software, il marchio e il design di Domia sono di proprietà di Domia e protetti dalle leggi sulla proprietà intellettuale. Nulla in questi Termini te ne trasferisce la titolarità.',
        ] },
        { id: 'liability', h: 'Responsabilità', p: [
          'Domia è fornita “così com’è”. Lavoriamo per mantenerla disponibile e sicura ma non garantiamo un funzionamento ininterrotto. Nei limiti consentiti dalla legge, Domia non risponde di danni indiretti o consequenziali, mancati guadagni o della condotta di Host e Ospiti. Per gli Host, la nostra responsabilità complessiva in ogni periodo di 12 mesi è limitata ai canoni pagati in quel periodo.',
          'Nulla in questi Termini limita la responsabilità che per legge non può essere limitata, incluse colpa grave e dolo, né i diritti dei consumatori previsti dal Codice del Consumo (D.Lgs. 206/2005).',
        ] },
        { id: 'termination', h: 'Sospensione e chiusura', p: [
          'Puoi chiudere il tuo account in qualsiasi momento contattandoci. Possiamo sospendere o chiudere un account che viola questi Termini o la legge, o che mette a rischio altri utenti. Quando possibile ti spiegheremo il motivo e ti daremo modo di rispondere.',
        ] },
        { id: 'law', h: 'Legge applicabile', p: [
          'I presenti Termini sono regolati dalla legge italiana. Per gli Host che agiscono come imprese è competente in via esclusiva il Foro di Milano. I consumatori possono agire davanti al giudice del luogo di residenza e utilizzare la piattaforma europea ODR per la risoluzione delle controversie online.',
        ] },
        { id: 'changes', h: 'Modifiche ai Termini', p: [
          'Possiamo aggiornare questi Termini. In caso di modifiche sostanziali ti avviseremo via email o nell’app almeno 15 giorni prima della loro efficacia e potremmo chiederti di accettare la nuova versione. Il numero di versione e la data in cima alla pagina indicano la versione in vigore.',
        ] },
        { id: 'contact', h: 'Contatti', p: [`${COMPANY} — ${EMAIL}`] },
      ],
    },
  },

  privacy: {
    en: {
      title: 'Privacy Policy',
      intro: `This policy explains how ${COMPANY} processes personal data when you use Domia, in line with the EU General Data Protection Regulation (GDPR) and the Italian Privacy Code.`,
      sections: [
        { id: 'controller', h: 'Who is responsible', p: [
          `${COMPANY} is the data controller for account and platform data. For booking data that an Owner manages about their own Guests, the Owner is the controller and Domia acts as processor on the Owner’s behalf. Contact: ${PRIVACY_EMAIL}.`,
        ] },
        { id: 'data', h: 'Data we collect', list: [
          'Account data: name, email, phone number and country, language, password (stored only as a secure hash).',
          'Owner data: property name and details, photos, rooms, prices, subscription and billing records (we never store full card numbers — only the brand and last 4 digits).',
          'Booking and messaging data: stay dates, number of guests, messages with Owners or the AI concierge.',
          'Technical data: IP address, browser/device information, log and security events, and records of your consent to these documents (date, version, IP address and browser).',
        ] },
        { id: 'purposes', h: 'Why we use it (legal bases)', list: [
          'To create and run your account and provide the service — performance of a contract.',
          'To process payments, issue invoices and meet tax obligations — legal obligation.',
          'To keep the platform secure, prevent fraud and duplicate accounts, and prove consent — legitimate interest.',
          'To send product news or marketing — only with your consent, which you can withdraw at any time.',
        ] },
        { id: 'sharing', h: 'Who we share it with', p: [
          'We share data only with providers that help us run Domia — cloud hosting (Amazon Web Services, EU region), payments (Stripe), email delivery and AI model providers — under data-processing agreements. Guest booking details are shared with the Owner of the property booked. We never sell personal data.',
        ] },
        { id: 'transfers', h: 'International transfers', p: [
          'Data is stored in the European Union. Where a provider processes data outside the EU, we rely on adequacy decisions or the European Commission’s Standard Contractual Clauses.',
        ] },
        { id: 'retention', h: 'How long we keep it', p: [
          'Account data is kept while your account is active and deleted or anonymised within 30 days of closure, except data we must keep by law (e.g. invoices, 10 years) or to defend legal claims. Security logs are kept for up to 12 months. Consent records are kept for as long as needed to prove consent.',
        ] },
        { id: 'rights', h: 'Your rights', p: [
          `You can ask to access, correct, delete, restrict or port your data, and object to processing based on legitimate interest, by writing to ${PRIVACY_EMAIL}. You also have the right to lodge a complaint with the Italian Data Protection Authority (Garante per la protezione dei dati personali).`,
        ] },
        { id: 'cookies', h: 'Cookies', p: [
          'We use only technical cookies needed to keep you signed in and remember your preferences (such as language). We do not use advertising cookies. If we add analytics in the future, we will ask for your consent first.',
        ] },
        { id: 'changes', h: 'Changes', p: [
          'We may update this policy. The version and date at the top of the page show the current version; material changes will be notified in advance.',
        ] },
      ],
    },
    it: {
      title: 'Informativa sulla privacy',
      intro: `Questa informativa spiega come ${COMPANY} tratta i dati personali quando usi Domia, in conformità al Regolamento europeo sulla protezione dei dati (GDPR) e al Codice Privacy italiano.`,
      sections: [
        { id: 'controller', h: 'Titolare del trattamento', p: [
          `${COMPANY} è titolare del trattamento per i dati dell’account e della piattaforma. Per i dati di prenotazione che un Host gestisce sui propri Ospiti, il titolare è l’Host e Domia agisce come responsabile del trattamento per suo conto. Contatto: ${PRIVACY_EMAIL}.`,
        ] },
        { id: 'data', h: 'Dati raccolti', list: [
          'Dati dell’account: nome, email, numero di telefono e paese, lingua, password (conservata solo come hash sicuro).',
          'Dati dell’Host: nome e dettagli della struttura, foto, camere, prezzi, abbonamento e fatturazione (non conserviamo mai il numero completo della carta — solo circuito e ultime 4 cifre).',
          'Dati di prenotazione e messaggi: date del soggiorno, numero di ospiti, messaggi con gli Host o con il concierge AI.',
          'Dati tecnici: indirizzo IP, informazioni su browser e dispositivo, log ed eventi di sicurezza, e registrazione del consenso a questi documenti (data, versione, indirizzo IP e browser).',
        ] },
        { id: 'purposes', h: 'Finalità e basi giuridiche', list: [
          'Creare e gestire il tuo account e fornire il servizio — esecuzione di un contratto.',
          'Elaborare i pagamenti, emettere fatture e adempiere agli obblighi fiscali — obbligo di legge.',
          'Mantenere la piattaforma sicura, prevenire frodi e account duplicati e dimostrare il consenso — legittimo interesse.',
          'Inviare novità sul prodotto o comunicazioni commerciali — solo con il tuo consenso, revocabile in qualsiasi momento.',
        ] },
        { id: 'sharing', h: 'Con chi condividiamo i dati', p: [
          'Condividiamo i dati solo con i fornitori che ci aiutano a gestire Domia — hosting cloud (Amazon Web Services, regione UE), pagamenti (Stripe), invio email e fornitori di modelli AI — sulla base di accordi sul trattamento dei dati. I dati di prenotazione dell’Ospite sono condivisi con l’Host della struttura prenotata. Non vendiamo mai i dati personali.',
        ] },
        { id: 'transfers', h: 'Trasferimenti internazionali', p: [
          'I dati sono conservati nell’Unione Europea. Se un fornitore tratta dati fuori dall’UE, ci basiamo su decisioni di adeguatezza o sulle Clausole Contrattuali Standard della Commissione Europea.',
        ] },
        { id: 'retention', h: 'Conservazione', p: [
          'I dati dell’account sono conservati finché l’account è attivo e cancellati o anonimizzati entro 30 giorni dalla chiusura, salvo i dati da conservare per legge (es. fatture, 10 anni) o per la difesa in giudizio. I log di sicurezza sono conservati fino a 12 mesi. Le registrazioni del consenso sono conservate per il tempo necessario a dimostrarlo.',
        ] },
        { id: 'rights', h: 'I tuoi diritti', p: [
          `Puoi chiedere l’accesso, la rettifica, la cancellazione, la limitazione o la portabilità dei tuoi dati e opporti ai trattamenti basati sul legittimo interesse scrivendo a ${PRIVACY_EMAIL}. Hai inoltre il diritto di proporre reclamo al Garante per la protezione dei dati personali.`,
        ] },
        { id: 'cookies', h: 'Cookie', p: [
          'Usiamo solo cookie tecnici necessari a mantenere l’accesso e ricordare le tue preferenze (come la lingua). Non usiamo cookie pubblicitari. Se in futuro aggiungeremo strumenti di analisi, ti chiederemo prima il consenso.',
        ] },
        { id: 'changes', h: 'Modifiche', p: [
          'Possiamo aggiornare questa informativa. La versione e la data in cima alla pagina indicano la versione in vigore; le modifiche sostanziali saranno comunicate in anticipo.',
        ] },
      ],
    },
  },
};
