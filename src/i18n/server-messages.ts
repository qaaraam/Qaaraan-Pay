import type { Lang } from "./format";

/**
 * Somali for the messages the server code sends back (errors in src/lib).
 * Keyed by the exact English text, so the server code stays in English and the tests keep working.
 * Approved by Dahir on 13 Dec 2026 together with so.ts. New lines need his approval.
 */
export const SO_MESSAGES: Record<string, string> = {
  "Add a photo or PDF of the payment.": "Ku dar sawir ama PDF ah lacag bixinta.",
  "Choose a member of this group.": "Dooro xubin kooxdan ka mid ah.",
  "Choose a photo (JPG or PNG).": "Dooro sawir (JPG ama PNG).",
  "Choose someone who is in the group now.": "Dooro qof hadda kooxda ku jira.",
  // Drafted 23 Dec 2026, waiting for approval.
  "Choose today or a later date.": "Dooro maanta ama taariikh ka dambeysa.",
  "Choose the date you paid.": "Dooro taariikhda aad bixisay.",
  "Hand the group over to another member before you leave.": "Ka hor intaadan bixin, kooxda u wareeji xubin kale.",
  // Drafted 26 Dec 2026 with the staff controls. Dahir corrects later.
  "Qaaraan Pay removed you from this group. Contact support.": "Qaaraan Pay ayaa kaa saartay kooxdan. La xiriir taageerada.",
  "Qaaraan Pay has suspended this member, so they cannot run the group.": "Qaaraan Pay ayaa hakisay xubintan, markaa kooxda ma maamuli karto.",
  "This group is stopped by Qaaraan Pay. Contact support.": "Kooxdan waxaa joojisay Qaaraan Pay. La xiriir taageerada.",
  "Qaaraan Pay has stopped the group you run. Contact support to close your account.":
    "Qaaraan Pay ayaa joojisay kooxda aad maamusho. La xiriir taageerada si akoonkaaga loo xiro.",
  "Stripe did not answer, so nothing was changed. Try again in a minute.": "Stripe ma jawaabin, markaa waxba lama beddelin. Daqiiqad kadib isku day mar kale.",
  "The bank has already shown this payment, so it cannot be undone.": "Bangigu horay ayuu lacag bixintan u muujiyay, markaa lagama noqon karo.",
  "Nothing was changed.": "Waxba lama beddelin.",
  "Only money in has a payer.": "Lacagta soo gasha oo keliya ayaa leh qof bixiyay.",
  "Only the odayga can do this.": "Odayga oo keliya ayaa tan samayn kara.",
  "Pay the £10 to open the group first. Then you can invite people.":
    "Marka hore bixi £10-ka si kooxda loo furo. Kadib dadka waad martiqaadi kartaa.",
  "Payments are not set up yet.": "Lacag bixinta weli lama diyaarin.",
  "Switch on two-step login before you open a group.": "Daar xaqiijinta laba tallaabo ka hor intaadan koox furin.",
  "Switch on two-step login under Security to manage your group.":
    "Si aad kooxdaada u maamusho, ka daar xaqiijinta laba tallaabo qaybta Ammaanka.",
  "That line was not found.": "Safkaas lama helin.",
  "That member already runs another group.": "Xubintaas horay ayay koox kale u maamushaa.",
  "That member must switch on two-step login first.": "Xubintaas marka hore waa inay daarto xaqiijinta laba tallaabo.",
  "A message can only be edited for 15 minutes.": "Fariinta waxaa la beddeli karaa 15 daqiiqo gudahood oo keliya.",
  "That message was not found.": "Fariintaas lama helin.",
  "That password is not right.": "Furaha sirta ahi sax ma aha.",
  "That photo is too big. Choose a smaller one.": "Sawirkaasi aad buu u weyn yahay. Dooro mid ka yar.",
  "That person is not in the group.": "Qofkaas kooxda kuma jiro.",
  "That proof was not found.": "Caddayntaas lama helin.",
  "The amount must be between 1p and £1,000,000.": "Lacagtu waa inay u dhexeysaa 1p iyo £1,000,000.",
  "The date must be today or earlier.": "Taariikhdu waa inay noqotaa maanta ama ka hor.",
  "The description must be 2 to 140 characters.": "Sharraxaaddu waa inay noqotaa 2 ilaa 140 xaraf.",
  "The file is too big. The most is 4 MB.": "Faylku aad buu u weyn yahay. Ugu badnaan waa 4 MB.",
  "The goal must be between £1 and £1,000,000.": "Hadafku waa inuu u dhexeeyaa £1 iyo £1,000,000.",
  "The odayga cannot be removed.": "Odayga kooxda lagama saari karo.",
  "The odayga does not pay the £1 a month.": "Odaygu ma bixiyo £1-ka bishii.",
  "The odayga removed you from this group. Speak to them first.": "Odayga ayaa kaa saaray kooxdan. Marka hore la hadal.",
  "The opening balance comes from the bank and cannot be changed.": "Haraaga bilowga wuxuu ka yimid bangiga, lama beddeli karo.",
  "The £10 is already paid.": "£10-ka horay ayaa loo bixiyay.",
  "This group is not open yet. Ask the odayga to finish opening it.":
    "Kooxdan weli lama furin. Odayga ka codso inuu dhammaystiro furitaankeeda.",
  "This invite link has expired or was replaced. Ask the odayga for a new one.":
    "Linkigan martiqaadka wuu dhacay ama waa la beddelay. Odayga ka codso mid cusub.",
  "This invite is for a different email address. Sign in with the email it was made for.":
    "Martiqaadkan waa email kale. Ku gal email-ka loo sameeyay.",
  "Write the person's email address, such as amina@example.com.": "Qor email-ka qofka, tusaale amina@example.com.",
  "That person is already in your group.": "Qofkaas horay ayuu kooxdaada ugu jiraa.",
  "That person was removed from your group, so they cannot be invited again.":
    "Qofkaas waa laga saaray kooxdaada, markaa mar kale lama martiqaadi karo.",
  "You have made too many invites today. Try again tomorrow.": "Maanta martiqaadyo badan ayaad samaysay. Berri isku day mar kale.",
  "That invite is no longer waiting.": "Martiqaadkaas mar dambe ma sugayo.",
  "This payment came with a proof, so its payer cannot be changed.":
    "Lacag bixintan caddayn ayay la timid, markaa qofka bixiyay lama beddeli karo.",
  "This proof was already checked.": "Caddayntan horay ayaa loo hubiyay.",
  "Tick the box to agree before you join.": "Calaamadee sanduuqa si aad u ogolaato ka hor intaadan ku biirin.",
  "Use a photo (JPG or PNG) or a PDF.": "Isticmaal sawir (JPG ama PNG) ama PDF.",
  "Write a message first.": "Marka hore qor fariin.",
  "Write a reason of at least 5 characters. The member will see it.": "Qor sabab ugu yaraan 5 xaraf ah. Xubintu way arki doontaa.",
  "Write the amount in pounds, such as 50 or 12.50.": "Lacagta ku qor gini, sida 50 ama 12.50.",
  "Write the goal as an amount in pounds, such as 2000 or 2,000.50.": "Hadafka ku qor lacag gini ah, sida 2000 ama 2,000.50.",
  "You already run a group. Each odayga runs one group.": "Horay ayaad koox u maamushaa. Oday kastaa hal koox ayuu maamulaa.",
  "You are not in this group.": "Kooxdan kuma jirtid.",
  "You are sending messages too fast. Wait a minute.": "Fariimaha si degdeg ah ayaad u diraysaa. Sug hal daqiiqo.",
  "You can only delete your own messages.": "Fariimahaaga oo keliya ayaad tirtiri kartaa.",
  "You have already paid.": "Horay ayaad u bixisay.",
  "You have no payments yet.": "Weli lacag bixin ma lihid.",
  "No payments were found in this file.": "Faylkan lagama helin wax lacag bixin ah.",
  "Choose what your message is about.": "Dooro waxa ay fariintaadu ku saabsan tahay.",
  "Write a little more, so we understand.": "Wax yar oo dheeraad ah qor, si aan u fahanno.",
  "You have sent many messages. Wait an hour, then send more.": "Fariimo badan ayaad dirtay. Saacad sug, kadibna dir kuwo kale.",
  "Staff accounts are closed by the super admin. Ask them to change your role first.":
    "Akoonnada shaqaalaha waxaa xira maamulaha sare. Marka hore ka codso inuu beddelo doorkaaga.",
  "You run a group. Hand it over to another member first, from your group's page.":
    "Koox ayaad maamushaa. Marka hore u wareeji xubin kale, bogga kooxdaada.",
};

const LABELS: Record<string, string> = { "The group name": "Magaca kooxda", "The name": "Magaca", "The purpose": "Ujeeddada", "The reason": "Sababta" };

const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^(.+) needs at least (\d+) characters\.$/, (m) => `${LABELS[m[1]] ?? m[1]} waa inuu ahaadaa ugu yaraan ${m[2]} xaraf.`],
  [/^A message can be at most (\d+) characters\.$/, (m) => `Fariintu ugu badnaan waa ${m[1]} xaraf.`],
  [/^(.+) can be at most (\d+) characters\.$/, (m) => `${LABELS[m[1]] ?? m[1]} ugu badnaan waa ${m[2]} xaraf.`],
  [/^Type (\S+) to confirm\.$/, (m) => `Qor ${m[1]} si aad u xaqiijiso.`],
];

/** The Somali for a server message, or the English when there is none yet. */
export function translateMessage(message: string, lang: Lang) {
  if (lang !== "so" || !message) return message;
  if (SO_MESSAGES[message]) return SO_MESSAGES[message];
  for (const [re, make] of PATTERNS) {
    const m = message.match(re);
    if (m) return make(m);
  }
  return message;
}
