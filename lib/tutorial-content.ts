import { compute, type FinanceState } from "@/lib/finance";
import type { Key, Lang } from "@/lib/i18n";
import { MADAGASCAR_PLACES, suggest } from "@/lib/suggestions";

export type StepId =
  | "salary"
  | "share"
  | "need"
  | "want"
  | "place"
  | "apply"
  | "overview"
  | "goal"
  | "addmonth"
  | "reached"
  | "profile"
  | "crypto"
  | "settings"
  | "install"
  | "feedback"
  | "privacy";

/** Practice values the learner is asked to enter. */
export const PRACTICE = {
  salary: 600000,
  share: 30,
  goal: 1000000,
  place: "antsirabe",
  need: { label: "Transport", amount: 50000 },
  want: { label: "Cinema", amount: 20000 },
};

/** `target` matches a data-tour attribute in the UI ("" = nothing highlighted). */
export const STEP_META: { id: StepId; target: string }[] = [
  { id: "salary", target: "salary" },
  { id: "share", target: "share" },
  { id: "need", target: "expense-form" },
  { id: "want", target: "expense-form" },
  { id: "place", target: "suggestions" },
  { id: "apply", target: "suggestions" },
  { id: "overview", target: "overview" },
  { id: "goal", target: "goal" },
  { id: "addmonth", target: "addmonth" },
  { id: "reached", target: "goal" },
  { id: "profile", target: "profile" },
  { id: "crypto", target: "crypto" },
  { id: "settings", target: "settings" },
  { id: "install", target: "install" },
  { id: "feedback", target: "feedback" },
  { id: "privacy", target: "" },
];

/** Progress of the practice boxes that live outside the financial state. */
export interface Flags {
  crypto: boolean;
  profile: boolean;
}
export const NO_FLAGS: Flags = { crypto: false, profile: false };

export function isDone(id: StepId, s: FinanceState, f: Flags): boolean {
  switch (id) {
    case "salary":
      return s.salary === PRACTICE.salary;
    case "share":
      return s.savingsPercent === PRACTICE.share;
    case "need":
      return s.expenses.some(
        (e) => e.kind === "need" && e.amount === PRACTICE.need.amount,
      );
    case "want":
      return s.expenses.some(
        (e) => e.kind === "want" && e.amount === PRACTICE.want.amount,
      );
    case "place":
      return s.placeId === PRACTICE.place;
    case "apply":
      return s.expenses.some((e) => typeof e.template === "string");
    case "goal":
      return s.goal.target === PRACTICE.goal;
    case "addmonth":
      return s.goal.saved > 0;
    case "reached":
      return s.goal.target > 0 && s.goal.saved >= s.goal.target;
    case "profile":
      return f.profile;
    case "crypto":
      return f.crypto;
    default:
      return true; // information-only steps
  }
}

/** "Do it for me": applies the practice value so later steps still make sense. */
export function autofill(
  id: StepId,
  s: FinanceState,
  tr: (key: Key) => string,
): FinanceState {
  const add = (
    kind: "need" | "want",
    p: { label: string; amount: number },
  ): FinanceState =>
    isDone(id, s, NO_FLAGS)
      ? s
      : {
          ...s,
          expenses: [
            { id: crypto.randomUUID(), label: p.label, amount: p.amount, kind },
            ...s.expenses,
          ],
        };

  switch (id) {
    case "salary":
      return { ...s, salary: PRACTICE.salary };
    case "share":
      return { ...s, savingsPercent: PRACTICE.share };
    case "need":
      return add("need", PRACTICE.need);
    case "want":
      return add("want", PRACTICE.want);
    case "place":
      return { ...s, placeId: PRACTICE.place, currency: "Ar" };
    case "apply": {
      const base = {
        ...s,
        salary: s.salary || PRACTICE.salary,
        placeId: s.placeId || PRACTICE.place,
      };
      const tier =
        MADAGASCAR_PLACES.find((p) => p.id === base.placeId)?.tier ?? 3;
      const created = suggest(compute(base).spendable, tier).map((i) => ({
        id: crypto.randomUUID(),
        label: tr(i.key),
        amount: i.amount,
        kind: i.kind,
        template: i.key as string,
      }));
      return {
        ...base,
        expenses: [...created, ...base.expenses.filter((e) => !e.template)],
      };
    }
    case "goal":
      return {
        ...s,
        goal: {
          ...s.goal,
          name: s.goal.name || "Laptop",
          target: PRACTICE.goal,
        },
      };
    case "addmonth":
      return {
        ...s,
        goal: { ...s.goal, saved: s.goal.saved + compute(s).toSave },
      };
    case "reached": {
      const target = s.goal.target || PRACTICE.goal;
      return {
        ...s,
        goal: {
          ...s.goal,
          name: s.goal.name || "Laptop",
          target,
          saved: Math.max(s.goal.saved, target),
        },
      };
    }
    default:
      return s;
  }
}

export interface StepText {
  title: string;
  text: string;
  task?: string;
}

export const STEP_TEXT: Record<Lang, Record<StepId, StepText>> = {
  en: {
    salary: {
      title: "Enter your salary",
      text: "This is your monthly income. Everything else is calculated from it.",
      task: "Type 600000 in the salary field. It is a practice amount.",
    },
    share: {
      title: "Choose what to save first",
      text: "This is the share of your salary you put aside on payday. The “Set aside” amount updates instantly, and you only spend the rest. You can type the percentage or move the slider.",
      task: "Set the share to 30%: type 30 or move the slider.",
    },
    need: {
      title: "Add a need",
      text: "Needs are things you cannot skip, like transport or food. Every expense lowers what is left to spend.",
      task: "Type Transport, amount 50000, keep Need selected, then press Add.",
    },
    want: {
      title: "Add a want",
      text: "Wants are optional extras. If you go over budget, cut a want, never your savings.",
      task: "Type Cinema, amount 20000, choose Want, then press Add.",
    },
    place: {
      title: "Tell us where you live",
      text: "Mitsitsy suggests a lean monthly budget that fits your salary and local prices, using a cost-of-living level for each place. Living elsewhere? Pick “Other country”, then set the price level and your currency.",
      task: "Choose Antsirabe in the list.",
    },
    apply: {
      title: "Add the suggested expenses",
      text: "One press adds rent, food, transport and more, sized for your salary. What is left over is a cushion you can add to your savings. Press again later and the suggestions are replaced, while your own expenses stay.",
      task: "Press “Add these expenses”.",
    },
    overview: {
      title: "Read your month",
      text: "“Left to spend” is what remains after savings and expenses. “Per day” is that amount divided by the days left in the month. The donut shows where your salary goes. Very large amounts are shown in short form, for example 1.25B, and hovering shows the full number.",
    },
    goal: {
      title: "Set a savings goal",
      text: "Give Mitsitsy a target and it estimates how long it takes at your saving rate, in days, months or years.",
      task: "Type 1000000 in Target amount.",
    },
    addmonth: {
      title: "Record your savings",
      text: "When payday comes and you set the money aside, press the button to add it to your goal. The chart shows your progress.",
      task: "Press the button to add this month’s savings.",
    },
    reached: {
      title: "Reach your goal",
      text: "When your savings reach the target, the bars give way to a small celebration. Try it.",
      task: "Type 1000000 in “Already saved”.",
    },
    profile: {
      title: "Several profiles on one device",
      text: "Each person gets their own profile, with their own passphrase and their own encrypted data. A name and an optional photo make it easy to pick yours on the lock screen. They are the only things not encrypted, so a nickname is fine. A photo is resized on your device and never uploaded.",
      task: "Type a nickname, and add a photo if you like.",
    },
    crypto: {
      title: "Your data is encrypted",
      text: "With a passphrase, your data is encrypted on this device (AES-256). The passphrase is never stored or sent, so nobody can recover it for you, not even us.",
      task: "In the practice box, type any passphrase of 10+ characters, press Encrypt, then try unlocking with a right and a wrong one.",
    },
    settings: {
      title: "Settings and backups",
      text: "In Settings you choose when the app locks itself, change your passphrase, the language and the theme, edit your profile name and photo, and export or import an encrypted backup. Wrong passphrases cause a growing delay. No app can protect a device that is already infected.",
    },
    install: {
      title: "Install it like an app",
      text: "If your browser offers it, the download icon in the top bar installs Mitsitsy on your phone or computer, with its own icon. On iPhone, use Share, then Add to Home Screen. After your first visit it also works without internet.",
    },
    feedback: {
      title: "Tell us what you think",
      text: "The “Send feedback” link at the bottom of every page opens a short form. Your message goes with basic device details, which you can read and delete, and your IP address is added automatically to help us block spam. Your salary, expenses and goals are never included.",
    },
    privacy: {
      title: "Private by design",
      text: "There is no account and no server for your data: what you type stays on this device, encrypted. Only anonymous visit counts are collected. The one exception is a message you choose to send us. Export an encrypted backup in Settings, since a forgotten passphrase cannot be recovered.",
    },
  },
  fr: {
    salary: {
      title: "Saisissez votre salaire",
      text: "C’est votre revenu mensuel. Tout le reste en est calculé.",
      task: "Tapez 600000 dans le champ du salaire. C’est un montant d’exercice.",
    },
    share: {
      title: "Choisissez ce que vous épargnez d’abord",
      text: "C’est la part de votre salaire mise de côté dès la paie. Le montant « à mettre de côté » se met à jour tout de suite, et vous ne dépensez que le reste. Vous pouvez taper le pourcentage ou déplacer le curseur.",
      task: "Réglez la part sur 30 % : tapez 30 ou déplacez le curseur.",
    },
    need: {
      title: "Ajoutez un besoin",
      text: "Les besoins sont ce qu’on ne peut pas éviter, comme le transport ou la nourriture. Chaque dépense réduit ce qui reste à dépenser.",
      task: "Tapez Transport, montant 50000, gardez Besoin, puis appuyez sur Ajouter.",
    },
    want: {
      title: "Ajoutez une envie",
      text: "Les envies sont des extras facultatifs. Si vous dépassez le budget, réduisez une envie, jamais votre épargne.",
      task: "Tapez Cinema, montant 20000, choisissez Envie, puis appuyez sur Ajouter.",
    },
    place: {
      title: "Dites-nous où vous habitez",
      text: "Mitsitsy propose un budget mensuel réduit adapté à votre salaire et aux prix locaux, avec un niveau de coût de la vie pour chaque lieu. Vous habitez ailleurs ? Choisissez « Autre pays », puis le niveau de prix et votre devise.",
      task: "Choisissez Antsirabe dans la liste.",
    },
    apply: {
      title: "Ajoutez les dépenses suggérées",
      text: "Un seul appui ajoute loyer, nourriture, transport et le reste, calibrés sur votre salaire. La part qui reste est une marge que vous pouvez ajouter à votre épargne. Si vous appuyez de nouveau plus tard, les suggestions sont remplacées et vos propres dépenses restent.",
      task: "Appuyez sur « Ajouter ces dépenses ».",
    },
    overview: {
      title: "Lisez votre mois",
      text: "« Reste à dépenser » est ce qui reste après l’épargne et les dépenses. « Par jour » est ce montant divisé par les jours restants du mois. Le graphique en anneau montre où va votre salaire. Les très grands montants s’affichent en abrégé, par exemple 1,25 Md, et le survol montre le nombre complet.",
    },
    goal: {
      title: "Fixez un objectif d’épargne",
      text: "Donnez un montant visé : Mitsitsy estime le temps nécessaire à votre rythme d’épargne, en jours, mois ou années.",
      task: "Tapez 1000000 dans « Montant visé ».",
    },
    addmonth: {
      title: "Enregistrez votre épargne",
      text: "Quand la paie arrive et que vous mettez l’argent de côté, appuyez sur le bouton pour l’ajouter à votre objectif. Le graphique montre votre progression.",
      task: "Appuyez sur le bouton pour ajouter l’épargne de ce mois.",
    },
    reached: {
      title: "Atteignez votre objectif",
      text: "Quand votre épargne atteint le montant visé, les barres laissent place à une petite célébration. Essayez.",
      task: "Tapez 1000000 dans « Déjà épargné ».",
    },
    profile: {
      title: "Plusieurs profils sur un appareil",
      text: "Chaque personne a son propre profil, avec sa propre phrase secrète et ses propres données chiffrées. Un nom et une photo facultative permettent de choisir le vôtre sur l’écran de verrouillage. Ce sont les seules informations non chiffrées, un pseudo suffit donc. La photo est redimensionnée sur votre appareil et n’est jamais envoyée.",
      task: "Tapez un pseudo et ajoutez une photo si vous voulez.",
    },
    crypto: {
      title: "Vos données sont chiffrées",
      text: "Avec une phrase secrète, vos données sont chiffrées sur cet appareil (AES-256). Elle n’est jamais stockée ni envoyée : personne ne peut la récupérer pour vous, pas même nous.",
      task: "Dans la zone d’exercice, tapez une phrase secrète d’au moins 10 caractères, appuyez sur Chiffrer, puis essayez de déverrouiller avec la bonne et avec une mauvaise.",
    },
    settings: {
      title: "Réglages et sauvegardes",
      text: "Dans les Réglages, vous choisissez quand l’application se verrouille, changez votre phrase secrète, la langue et le thème, modifiez le nom et la photo du profil, et exportez ou importez une sauvegarde chiffrée. Les mauvaises phrases secrètes déclenchent un délai croissant. Aucune application ne protège un appareil déjà infecté.",
    },
    install: {
      title: "Installez-la comme une application",
      text: "Si votre navigateur le propose, l’icône de téléchargement de la barre du haut installe Mitsitsy sur votre téléphone ou ordinateur, avec sa propre icône. Sur iPhone, utilisez Partager, puis « Sur l’écran d’accueil ». Après votre première visite, elle fonctionne aussi sans internet.",
    },
    feedback: {
      title: "Dites-nous ce que vous en pensez",
      text: "Le lien « Envoyer un avis » en bas de chaque page ouvre un court formulaire. Votre message part avec quelques informations sur l’appareil, que vous pouvez lire et supprimer, et votre adresse IP est ajoutée automatiquement pour nous aider à bloquer le spam. Votre salaire, vos dépenses et vos objectifs ne sont jamais inclus.",
    },
    privacy: {
      title: "Confidentiel par conception",
      text: "Pas de compte ni de serveur pour vos données : ce que vous saisissez reste sur cet appareil, chiffré. Seuls des comptages de visites anonymes sont collectés. La seule exception est un message que vous choisissez de nous envoyer. Exportez une sauvegarde chiffrée dans les Réglages, car une phrase secrète oubliée est irrécupérable.",
    },
  },
  mg: {
    salary: {
      title: "Ampidiro ny karamanao",
      text: "Io no vola miditra isam-bolana. Avy amin’izany ny zavatra rehetra hafa no kajiana.",
      task: "Soraty 600000 ao amin’ny saha karama. Vola fampiharana ihany izany.",
    },
    share: {
      title: "Fidio ny hotehirizina aloha",
      text: "Io ny anjara karama apetrakao rehefa mandray karama. Miova avy hatrany ny vola « hotehirizina », ary ny sisa ihany no andaniana. Azonao soratana ny isan-jato na afindra ny slider.",
      task: "Apetraho amin’ny 30% ny anjara: soraty 30 na afindrao ny slider.",
    },
    need: {
      title: "Ampio filàna",
      text: "Ny filàna dia ireo tsy azo ihodivirana, toy ny fitaterana na ny sakafo. Mampihena ny sisa handaniana ny fandaniana rehetra.",
      task: "Soraty hoe Transport, vola 50000, avelao ho Filàna, ary tsindrio ny Ampio.",
    },
    want: {
      title: "Ampio faniriana",
      text: "Ny faniriana dia fanampiny azo tsy atao. Raha mihoatra ny teti-bola ianao, ahena ny faniriana, fa tsy ny fitehirizana.",
      task: "Soraty hoe Cinema, vola 20000, fidio ny Faniriana, ary tsindrio ny Ampio.",
    },
    place: {
      title: "Lazao izay toerana onenanao",
      text: "Manolotra teti-bola isam-bolana voafetra mifanaraka amin’ny karamanao sy ny vidin-javatra eo an-toerana ny Mitsitsy, miaraka amin’ny haavon’ny fiainana isaky ny toerana. Misy toerana hafa onenanao? Fidio ny « Firenena hafa », dia ny haavon’ny vidiny sy ny volanao.",
      task: "Fidio ny Antsirabe ao amin’ny lisitra.",
    },
    apply: {
      title: "Ampio ny fandaniana naroso",
      text: "Tsindrio indray mandeha dia miampy hofan-trano, sakafo, fitaterana sy ny hafa, mifanaraka amin’ny karamanao. Ny sisa dia fiarovana azonao ampiana amin’ny fitehirizana. Raha tsindrianao indray any aoriana, soloina ny soso-kevitra fa mijanona ny fandaniana nampidirinao.",
      task: "Tsindrio ny « Ampio ireo fandaniana ireo ».",
    },
    overview: {
      title: "Vakio ny volanao",
      text: "Ny « sisa handaniana » dia ny sisa aorian’ny fitehirizana sy ny fandaniana. Ny « isan’andro » dia io vola io zaraina amin’ny andro sisa amin’ny volana. Ny sary boribory no mampiseho ny fizaran’ny karamanao. Aseho amin’ny endrika fohy ny vola lehibe be, ohatra 1,25 Md, ary hita ny isa feno rehefa mitsangana eo amboniny ny totozy.",
    },
    goal: {
      title: "Mametraha tanjona fitehirizana",
      text: "Omeo vola tiana ho tratra ny Mitsitsy dia hanombanana ny fotoana ilaina araka ny fitehirizanao, amin’ny andro, volana na taona.",
      task: "Soraty 1000000 ao amin’ny « Vola tiana ho tratra ».",
    },
    addmonth: {
      title: "Soraty ny fitehirizanao",
      text: "Rehefa tonga ny karama ary natokanao ny vola, tsindrio ny bokotra hanampiana azy amin’ny tanjona. Ny sary no mampiseho ny fandrosoanao.",
      task: "Tsindrio ny bokotra hanampiana ny fitehirizan’ity volana ity.",
    },
    reached: {
      title: "Tratrao ny tanjona",
      text: "Rehefa tonga amin’ny vola tiana ny fitehirizanao, dia misolo ny tsipika ny fankalazana kely. Andramo.",
      task: "Soraty 1000000 ao amin’ny « Efa voatahiry ».",
    },
    profile: {
      title: "Profil maromaro amin’ny fitaovana iray",
      text: "Samy manana profilany ny olona tsirairay, miaraka amin’ny teny miafina sy angona voasoratra mafina manokana. Ny anarana sy ny sary (tsy voatery) no ahafahana mifidy ny anao eo amin’ny efijery fanidiana. Ireo ihany no tsy voasoratra mafina, ka ampy ny solon’anarana. Ovaina habe ao amin’ny fitaovanao ny sary ary tsy alefa mihitsy.",
      task: "Soraty ny solon’anarana, ary ampio sary raha tianao.",
    },
    crypto: {
      title: "Voasoratra mafina ny angonao",
      text: "Miaraka amin’ny teny miafina, voasoratra mafina ao amin’ity fitaovana ity ny angonao (AES-256). Tsy tehirizina na alefa mihitsy izany: tsy misy afaka mamerina azy ho anao, na izahay aza.",
      task: "Ao amin’ny faritra fampiharana, soraty teny miafina misy 10 tarehintsoratra farafahakeliny, tsindrio ny Asio fanafenana, dia andramo ny hanokatra amin’ny marina sy ny diso.",
    },
    settings: {
      title: "Fandrindrana sy backup",
      text: "Ao amin’ny Fandrindrana no isafidiananao ny fotoana hanidiana ny rindrambaiko, ny fanovana ny teny miafina, ny fiteny sy ny endrika, ny fanovana ny anarana sy sary amin’ny profil, ary ny fanavahana na fampidirana backup voasoratra mafina. Ny teny miafina diso dia mitarika fiandrasana mitombo. Tsy misy rindrambaiko afaka miaro fitaovana efa voan’ny virus.",
    },
    install: {
      title: "Apetraho toy ny rindrambaiko",
      text: "Raha manolotra izany ny navigateur, ny kisary fampidinana eo amin’ny tsipika ambony no mametraka ny Mitsitsy amin’ny findainao na solosainanao, miaraka amin’ny kisary manokana. Amin’ny iPhone, ampiasao ny Zaraina, dia « Ampio amin’ny efijery fandraisana ». Aorian’ny fitsidihanao voalohany, mandeha tsy misy internet koa izy.",
    },
    feedback: {
      title: "Lazao anay ny heviny",
      text: "Ny rohy « Alefaso ny hevitrao » eo ambany amin’ny pejy rehetra no manokatra fisie fohy. Mivoaka miaraka amin’ny mombamomba ny fitaovana kely ny hafatrao, azonao vakiana sy fafana, ary ampiana ho azy ny adiresy IP-nao mba hanampy anay hanakana ny spam. Tsy tafiditra mihitsy ny karama, ny fandaniana ary ny tanjonao.",
    },
    privacy: {
      title: "Tsiambaratelo hatrany am-piandohana",
      text: "Tsy misy kaonty na serivera ho an’ny angonao: mijanona ao amin’ity fitaovana ity ny soratanao, voasoratra mafina. Kajy fitsidihana tsy fantatra anarana ihany no angonina. Ny hafatra safidinao halefa aminay ihany no hafa. Avoaka backup voasoratra mafina ao amin’ny Fandrindrana, satria tsy azo averina ny teny miafina adino.",
    },
  },
};
