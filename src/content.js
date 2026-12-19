// All health wording lives here, so it can be reviewed or translated in one place.
export const URLS = {
  nin: 'https://nin.res.in/dietaryguidelines/pdfjs/locale/DGI_2024.pdf', // ICMR-NIN, Dietary Guidelines for Indians, 2024
  guide: 'https://academic.oup.com/humrep/article/38/9/1655/7242360',
  who: 'https://www.who.int/news-room/fact-sheets/detail/polycystic-ovary-syndrome',
  pill: 'https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/',
  medline: 'https://medlineplus.gov/druginfo/meds/',
  rename: 'https://pubmed.ncbi.nlm.nih.gov/42119588/',
  fertility: 'https://pubmed.ncbi.nlm.nih.gov/22018120/',
}

export const QUESTIONS = [
  ['age', 'How old are you?', ['18 to 44', '45 or over']],
  ['since', 'How long ago was your first period?', ['Not started yet', 'Under 1 year', '1-3 years', '3-8 years', 'Over 8 years']],
  ['horm', 'Right now, are you using hormonal contraception, pregnant or breastfeeding?', ['No', 'Yes']],
  ['gap', 'Usually, how many days from the start of one period to the start of the next?', ['Under 21', '21 to 35', '36 to 45', 'Over 45', 'Changes a lot', 'Not sure']],
  ['long', 'In the past year, did you ever go more than 90 days without a period?', ['Yes', 'No', 'Not sure']],
  ['count', 'How many periods did you have in the past 12 months?', ['Fewer than 8', '8 or more', 'Not sure']],
]
export const SIGNS = ['Thick, dark hair on chin, chest or belly', 'Acne that keeps coming back', 'Hair thinning on the scalp', 'Dark, velvety skin on neck or armpits', 'Weight change I can’t explain', 'Close family with PCOS or type 2 diabetes']
export const RED = ['Soaking a pad every hour for several hours', 'Severe belly or pelvic pain', 'I could be pregnant', 'Facial hair or a deeper voice that came on fast', 'Bleeding again after a year with no periods']
export const SYMPTOMS = ['Acne', 'Hair growth', 'Hair loss', 'Low mood', 'Tired', 'Cramps', 'Heavy flow', 'Medicine side effect']

export const STEPS = {
  post: [
    ['sugar', 'Get a blood sugar test', 'At any weight. The 2023 guideline calls the 2-hour glucose drink test (OGTT) the most accurate, then a re-check every 1 to 3 years.'],
    ['lipid', 'Get a cholesterol test', 'Advised for everyone at diagnosis, whatever their age or weight.'],
    ['bp', 'Have your blood pressure checked', 'Once a year, and before planning a pregnancy.'],
    ['why', 'Ask which signs your diagnosis is based on', 'Adults need two of three: irregular periods, signs of high androgens, or ovary changes on ultrasound or AMH.'],
    ['rx', 'Understand each medicine you were given', 'Look each one up in Explain, then ask what it is for in your case.'],
    ['gapplan', 'Agree what to do about long gaps', 'Long stretches without periods can let the womb lining build up. Ask when you should call.'],
    ['mood', 'Tell someone how you are feeling', 'Anxiety and depression are more common with PCOS. Screening for both is part of standard care.'],
    ['next', 'Book the follow-up before you leave', 'Agree on a date, and on what should have changed by then.'],
  ],
  pre: [
    ['check', 'Do the two-minute check', 'It tells you whether your signs are worth taking to a doctor.'],
    ['log', 'Log your last few periods', 'Start dates are the most useful thing you can bring.'],
    ['photo', 'Note skin and hair changes', 'Write down when they began and what you have tried. Removing hair can hide a sign, so mention it.'],
    ['ask', 'Build your question list', 'Short visits go better with three questions ready.'],
    ['book', 'Book a gynaecologist, endocrinologist or general doctor', 'Any of them can start the assessment, whether or not you are married.'],
  ],
}

export const SAID = [
  ['“Just lose weight”', 'PCOS happens at every weight, and lean women have it too. Healthy eating and movement help everyone with PCOS, but no single diet has been shown to be best. Weight is never the whole plan.', 'What is the plan for my periods, skin and blood sugar, apart from weight?'],
  ['“You’re thin, it can’t be PCOS”', 'Weight is not one of the diagnostic criteria. Blood sugar problems can also occur in PCOS without higher weight.', 'Can we check me against the actual criteria, and test my blood sugar?'],
  ['“Come back after marriage”', 'PCOS affects periods, skin, mood and long-term health, not only pregnancy. None of that waits for marriage.', 'I’m not asking about pregnancy today. What can we do for my symptoms and health now?'],
  ['“The pill is for married women”', 'In PCOS the pill is a recommended treatment for irregular periods and excess hair. It is prescribed for a medical reason. Marriage has nothing to do with it.', 'Is the pill safe for me with my history, and what is it treating?'],
  ['“The pill will make you infertile”', 'Studies find no lasting effect. There may be a short delay of a few months after stopping. Irregular ovulation, which PCOS itself causes, can return once you stop.', 'If I want a baby later, when should I stop this and what happens next?'],
  ['“You’ll never have children”', 'Many women with PCOS become pregnant, some with help to ovulate. Irregular ovulation also does not mean you can’t get pregnant, so use contraception if you need it.', 'If I want children someday, what would the steps be?'],
  ['“This supplement cures PCOS”', 'There is currently no cure. Symptoms can be managed. For inositol, the guideline found limited evidence of benefit.', 'Is there good evidence for this, and does it clash with my medicines?'],
]

// [title, meaning, extra search words]
export const WORDS = [
  ['PCOS, also called PMOS', 'A common hormone condition. It can affect periods, skin, hair, mood and how the body handles sugar. In May 2026 experts renamed it polyendocrine metabolic ovarian syndrome (PMOS), because the old name wrongly suggests cysts. The diagnosis and treatment are the same, and both names will be used for some years.', 'pcod polycystic'],
  ['Polycystic ovaries on a scan', 'The “cysts” are small follicles, which are egg sacs that paused early. You can have PCOS without them, and have them without PCOS.', 'ultrasound pcom usg bulky follicles string of pearls'],
  ['Androgens and hyperandrogenism', 'Androgens are hormones, such as testosterone, that everyone has. Higher levels can cause acne, facial or body hair, and thinning scalp hair. The pill makes this blood test unreliable. Don’t stop the pill for a test unless your doctor plans it with you.', 'testosterone hirsutism dheas'],
  ['Insulin resistance', 'The body needs more insulin than usual to manage sugar. It raises the risk of type 2 diabetes, at any weight.', 'sugar hba1c ogtt glucose diabetes homa'],
  ['Anovulation and oligomenorrhoea', 'Anovulation means an egg is not released in that cycle. Oligomenorrhoea means infrequent periods. Amenorrhoea means no periods.', 'irregular ovulation amenorrhea oligomenorrhea'],
  ['AMH', 'A blood test linked to the number of small follicles. In adults it can be used instead of an ultrasound. It can’t diagnose PCOS on its own.', 'anti mullerian hormone'],
  ['Endometrium', 'The lining of the womb. When periods are far apart it can thicken, which raises the risk of cell changes and cancer over time. That is why doctors may treat long gaps even when you don’t mind them.', 'womb lining thickness'],
]

// n name, b brands, k search words, f for, c common effects, t tell the doctor, u urgent, s stopping, l source
export const MEDS = [
  { n: 'Metformin', b: 'Glycomet', k: 'glucophage', f: 'Helps the body use insulin. It was made for type 2 diabetes. In PCOS it is used for blood sugar and sometimes periods, so being given it doesn’t mean you have diabetes.', c: 'Nausea, diarrhoea, tummy pain, less appetite, a change in taste. These usually ease after a couple of weeks. It can also lower vitamin B12.', t: 'Kidney, liver or heart problems, a severe infection, or heavy drinking. Also if you are pregnant or breastfeeding.', u: 'Vomiting with muscle cramps, trouble breathing and severe tiredness.', s: 'Talk to your doctor first. If you are vomiting, have diarrhoea or a fever, ask for advice that day because of dehydration.', l: 'https://www.nhs.uk/medicines/metformin/' },
  { n: 'Combined pill (ethinylestradiol + a progestogen)', b: 'Ovral-L, Femilon, Yasmin', k: 'ethinyl estradiol levonorgestrel desogestrel drospirenone yaz novelon birth control ocp cocp oral contraceptive', f: 'Gives regular bleeds, protects the womb lining, and lowers androgens to help with acne and hair. In PCOS it is a treatment, whether or not you need contraception.', c: 'Spotting in the first months, nausea, headaches, sore breasts, mood changes. The NHS says there is no evidence that it causes weight gain. Ask about switching if effects last over 3 months.', t: 'Migraine with aura, past clots or clots in close family, high blood pressure, heart disease or stroke, breast cancer, liver or gallbladder problems, diabetes complications, or smoking at 35 or over.', u: 'Pain or swelling in one leg, chest pain, trouble breathing, sudden weakness or trouble speaking. Clots are rare, up to 1 in 1,000 users.', s: 'Ask about your options before stopping. Symptoms can return, and you can become pregnant straight away.', l: URLS.pill },
  { n: 'Cyproterone + ethinylestradiol', b: 'Diane-35, Krimson 35', k: 'ginette', f: 'A type of combined pill that also blocks androgens, used for acne and excess hair. The guideline places it second, after other combined pills.', c: 'Similar to other combined pills: spotting, nausea, headaches, sore breasts, mood changes.', t: 'The same list as the combined pill, especially clots and migraine with aura. Clot risk is higher than with some other pills. Ask why this one was chosen.', u: 'Pain or swelling in one leg, chest pain, trouble breathing, sudden weakness or trouble speaking.', s: 'Ask about other options before stopping. Also ask how long you are meant to take it.', l: URLS.guide },
  { n: 'Medroxyprogesterone', b: 'Deviry, Provera', k: 'meprate', f: 'A progestogen used to bring on a period after a long gap. A short course is not contraception.', c: 'Breast tenderness, spotting, changed flow, upset stomach, sleepiness or trouble sleeping.', t: 'If you could be pregnant, or have had clots, stroke, breast cancer, liver disease, migraine, depression or unexplained bleeding.', u: 'Pain or swelling in one leg, chest pain, trouble breathing, vision changes, slurred speech.', s: 'Don’t stop without asking. Also ask when bleeding should come, and what to do if it doesn’t.', l: URLS.medline + 'a682470.html' },
  { n: 'Norethisterone', b: 'Primolut-N, Regestrone', k: 'norethindrone', f: 'A progestogen used for abnormal bleeding or to restart periods.', c: 'Irregular bleeding, tender breasts, nausea, bloating, acne, sleep problems.', t: 'If you could be pregnant, or have had clots, heart attack, stroke, breast cancer, liver disease, migraine or depression, or if you smoke.', u: 'Pain or warmth in one leg, chest pain, trouble breathing, vision changes, sudden weakness or trouble speaking.', s: 'Don’t stop without asking your doctor.', l: URLS.medline + 'a604034.html' },
  { n: 'Spironolactone', b: 'Aldactone', k: '', f: 'Sold for blood pressure and heart problems, so the leaflet may look odd. In PCOS it blocks androgens, to reduce excess hair. It is usually considered after at least 6 months of the pill or cosmetic treatment.', c: 'Irregular periods, breast tenderness, tiredness, stomach upset.', t: 'Kidney or liver disease, Addison’s disease, high potassium. Also potassium supplements, salt substitutes, or regular ibuprofen-type painkillers.', u: 'Muscle weakness, abnormal heartbeat, fainting, or passing much less urine.', s: 'Use effective contraception if pregnancy is possible, because it can affect a baby’s development. Call your doctor at once if you become pregnant. Don’t stop without asking.', l: URLS.medline + 'a682627.html' },
  { n: 'Letrozole', b: 'Letroz, Femara', k: '', f: 'The leaflet talks about breast cancer. In PCOS it is given to help release an egg when you are trying for a baby, and the guideline recommends it first for this. Being given it doesn’t mean you have cancer.', c: 'Hot flushes, tiredness, nausea, aches, low mood, trouble sleeping.', t: 'If you could already be pregnant, or are breastfeeding. If you are not trying for a baby, ask why it was prescribed.', u: 'Swelling or pain in one leg or arm, severe chest pain, or signs of a stroke.', s: 'For fertility it is taken on set days of the cycle. Confirm the exact days with your doctor.', l: 'https://www.nhs.uk/medicines/letrozole/' },
  { n: 'Inositol (myo-inositol)', b: 'many supplement brands', k: 'myoinositol chiro', f: 'A supplement, not a cure. The guideline says it may be considered by preference, but evidence of benefit for ovulation, hair or weight is limited.', c: 'Contents vary by brand. Check the label for other ingredients.', t: 'If you are pregnant, trying for a baby, or take diabetes medicine.', u: 'Swelling of the face or trouble breathing after taking it.', s: 'Don’t swap a prescribed medicine for it without asking.', l: URLS.guide },
]

export const ASK = {
  pre: ['Could these signs be PCOS, or something else?', 'Which tests do I need, and what does each one rule out?', 'Do I need a scan? (Often not needed if periods and androgen signs are both present)', 'Should my thyroid and prolactin be checked?', 'What should I do if my next period doesn’t come?', 'When should I come back?'],
  post: ['Which signs is my diagnosis based on?', 'What is each medicine for, and how long will I take it?', 'Which side effects should make me call you?', 'Can I have a glucose tolerance test and a cholesterol test?', 'How long a gap between periods is too long for me?', 'What are my options if I don’t want this medicine?', 'What would change if I want a baby later, or don’t want one?', 'What can I do about hair and acne while I wait for results?'],
}

const NHS = 'https://www.nhs.uk/', TIP = {
  eat: ['NHS', NHS + 'live-well/eat-well/how-to-eat-a-balanced-diet/eight-tips-for-healthy-eating/'],
  iron: ['NHS', NHS + 'conditions/iron-deficiency-anaemia/'],
  vitd: ['NHS', NHS + 'conditions/vitamins-and-minerals/vitamin-d/'],
  calc: ['NHS', NHS + 'conditions/vitamins-and-minerals/calcium/'],
  breath: ['NHS', NHS + 'mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/'],
  act: ['NHS', NHS + 'live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/'],
  mind: ['NHS', NHS + 'mental-health/self-help/guides-tools-and-activities/five-steps-to-mental-wellbeing/'],
  diet: ['WHO', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'],
  wact: ['WHO', 'https://www.who.int/news-room/fact-sheets/detail/physical-activity'],
  acne: ['NHS', NHS + 'conditions/acne/'],
  teeth: ['NHS', NHS + 'live-well/healthy-body/how-to-keep-your-teeth-clean/'],
  cerv: ['NHS', NHS + 'conditions/cervical-screening/'],
  breast: ['NHS', NHS + 'tests-and-treatments/how-to-check-your-breasts-or-chest/'],
  pain: ['NHS', NHS + 'conditions/period-pain/'],
  walk: ['Sports Medicine, 2022', 'https://pubmed.ncbi.nlm.nih.gov/35147898/'],
  order: ['Diabetes, Obesity and Metabolism, 2019', 'https://pubmed.ncbi.nlm.nih.gov/30101510/'],
  sleep: ['CDC', 'https://stacks.cdc.gov/view/cdc/115628/cdc_115628_DS1.pdf'],
  fibre: ['NHS', NHS + 'live-well/eat-well/digestive-health/how-to-get-more-fibre-into-your-diet/'],
  guide: ['2023 PCOS Guideline', URLS.guide],
}
// [picture, title, text, source]
export const TIPS = [
  ['water', 'Start with a glass of water', 'Aim for about eight glasses a day, counting other drinks, and more when it’s very hot.', 'nin:106'],
  ['move', 'Take a short walk after you eat', 'Even a few minutes of easy walking softens the rise in blood sugar after a meal.', 'walk'],
  ['breath', 'Breathe for five minutes', 'In through your nose, out through your mouth, counting slowly to five each way.', 'breath'],
  ['cup', 'Give your chai some space', 'Tea and coffee reduce how much iron you absorb. Keep them at least an hour away from meals.', 'nin:108'],
  ['plate', 'Sabzi and dal first, rice or roti last', 'Eating vegetables and protein before carbs can lead to a smaller blood sugar rise.', 'order'],
  ['moon', 'Pick a bedtime and keep it', 'Going to bed and waking at the same time each day helps you sleep, even at weekends.', 'sleep'],
  ['heart', 'Call someone you like', 'Good relationships are important for mental wellbeing. Five minutes counts.', 'mind'],
  ['plate', 'Add one more fruit or vegetable', 'Aim for about 400 g of vegetables and 100 g of fruit a day. Most of us eat far less.', 'nin:66'],
  ['move', 'Any movement is better than none', 'Stairs, sweeping, dancing in the kitchen. It all counts.', 'wact'],
  ['skin', 'Hands off that spot', 'Picking or squeezing can leave a scar. Let it heal.', 'acne'],
  ['sun', 'Think about vitamin D', 'People with darker skin may make less of it from sunlight. Ask your doctor if you should take some.', 'vitd'],
  ['plate', 'Make dal the hero today', 'Lentils, beans and chickpeas are an easy way to eat more fibre.', 'nin:76'],
  ['cup', 'Squeeze in some vitamin C', 'Guava, orange or a squeeze of lemon with a meal helps you absorb more iron from plant foods.', 'nin:59'],
  ['heart', 'Notice three things around you', 'A colour, a sound, a smell. Paying attention to now can lift your wellbeing.', 'mind'],
  ['moon', 'Aim for seven hours or more', 'That’s what adults need each night. What would you move to make room?', 'sleep'],
  ['move', 'Break up long sitting', 'Cut down the time you spend sitting. Watching TV? Get up and move in the ad breaks.', 'nin:88'],
  ['plate', 'Taste before you salt', 'Keep salt under 5 g a day, about a teaspoon, including what’s in pickles and snacks.', 'diet'],
  ['skin', 'Wash gently, twice a day', 'A mild cleanser is enough. Scrubbing can irritate skin and make acne worse.', 'acne'],
  ['breath', 'Relax your shoulders', 'Let them drop, then take ten slow breaths without forcing them.', 'breath'],
  ['move', 'Build some strength', 'Squats, carrying bags or lifting weights. Aim to work all your main muscles at least two days a week.', 'nin:87'],
  ['heart', 'Do a small kindness', 'Helping someone else is good for your own wellbeing too.', 'mind'],
  ['plate', 'Keep the skin on', 'Potatoes, apples and cucumbers have more fibre with their skins. Wash them well.', 'fibre'],
  ['moon', 'Make the room dark and quiet', 'A quiet, dark room at a comfortable temperature helps you sleep.', 'sleep'],
  ['water', 'Swap one sweet drink', 'Try water, or chaas without sugar, in place of one soft drink today.', 'diet'],
  ['skin', 'Period cramps? Try warmth', 'Hold a wrapped hot water bottle to your tummy, or take a warm shower.', 'pain'],
  ['sun', 'Feed your bones', 'Milk, curd, ragi, sesame seeds and greens like amaranth all give you calcium.', 'nin:59'],
  ['move', 'Find your brisk', 'Walk fast enough to breathe harder but still be able to talk. That’s moderate activity.', 'nin:87'],
  ['plate', 'Count the hidden sugar', 'Keep added sugar under about 12 teaspoons a day. Half that is better still.', 'diet'],
  ['heart', 'Learn one small thing', 'A recipe, a chord, a word. Learning something new can build your confidence.', 'mind'],
  ['skin', 'Check your breasts this month', 'Look and feel for lumps or changes about once a month. See a doctor about anything new.', 'breast'],
  ['cup', 'Last coffee, earlier', 'Skip caffeine before bedtime so it doesn’t keep you awake.', 'sleep'],
  ['plate', 'A handful of nuts', 'Nuts, peanuts or roasted chana make a healthy snack. Keep the salt low.', 'nin:18'],
  ['move', 'Moving lifts your mood', 'Being active changes your brain chemistry in ways that can help you feel better.', 'mind'],
  ['water', 'Keep water in sight', 'A bottle on your desk is the easiest reminder to drink.', 'eat'],
  ['skin', 'Take make-up off first', 'Clear it at the end of the day so it doesn’t sit on your skin overnight.', 'acne'],
  ['breath', 'Make breathing a habit', 'It helps most when you do it regularly. Try it at the same time each day.', 'breath'],
  ['plate', 'There’s no perfect diet', 'For PCOS, no single eating plan has been shown to be best. Choose one you can keep.', 'guide'],
  ['moon', 'Leave the phone outside', 'Keeping devices out of the bedroom helps you sleep.', 'sleep'],
  ['move', 'Choose what you enjoy', 'Dance, yoga, badminton. You’re more likely to keep doing what you like.', 'mind'],
  ['sun', 'Brush for two minutes', 'Twice a day with fluoride toothpaste. Once should be just before bed.', 'teeth'],
  ['plate', 'Switch one grain', 'Try whole wheat, brown rice or millet in one meal today.', 'nin:18'],
  ['heart', 'You’re allowed to ask again', 'If an answer at the clinic wasn’t clear, ask for it in simpler words.', null],
  ['move', 'Build up to 150 minutes', 'That’s the weekly goal for moderate activity. About 20 minutes a day gets you there.', 'wact'],
  ['skin', 'Know about cervical screening', 'It can catch changes early. Ask your doctor when you are due and which test is offered.', 'cerv'],
  ['water', 'More fibre needs more water', 'Drink enough as you add fibre, to keep things moving comfortably.', 'nin:35'],
  ['plate', 'Eat fruit whole', 'Whole fruit beats juice because it keeps its fibre. Have fresh juice only now and then.', 'nin:108'],
  ['breath', 'Pause before you reply', 'One slow breath in and out before a hard message or call.', 'breath'],
  ['moon', 'Let the day tire you out', 'Being active in the daytime can help you fall asleep at night.', 'sleep'],
  ['skin', 'Choose oil-free products', 'Look for “non-comedogenic” on the label. It means it’s less likely to clog pores.', 'acne'],
  ['move', 'Cramps? Move gently', 'A walk, light yoga or cycling may ease period pain.', 'pain'],
  ['sun', 'Spit, don’t rinse', 'After brushing, leave the fluoride on your teeth. Rinsing washes it away.', 'teeth'],
  ['plate', 'Go easy on deep-fried snacks', 'Some contain trans fats, which have no place in a healthy diet.', 'diet'],
  ['heart', 'Low mood is worth mentioning', 'Anxiety and low mood are common with PCOS. They deserve care like any other symptom.', 'guide'],
  ['cup', 'Always tired?', 'Tiredness, breathlessness and pale skin can be signs of low iron. A blood test can check.', 'iron'],
  ['moon', 'Dim the evening', 'Finish heavy meals and caffeine well before bed, and let the evening slow down.', 'sleep'],
  ['move', 'Ten minutes is enough to start', 'Short bursts add up across the day.', 'guide'],
  ['plate', 'Add fibre slowly', 'One change at a time gives your stomach time to adjust.', 'fibre'],
  ['skin', 'Change out of sweaty clothes', 'If you get acne on your body, loose and breathable clothes can help.', 'acne'],
  ['heart', 'Be as kind to yourself as to a friend', 'PCOS is a health condition. It isn’t your fault.', null],
  ['sun', 'Check the calendar', 'Is there a blood pressure, sugar or follow-up visit due? PCOS care includes a yearly blood pressure check.', 'guide'],
].map(([art, title, text, s]) => ({ art, title, text, source: s?.startsWith('nin:') ? ['ICMR-NIN', `${URLS.nin}#page=${s.slice(4)}`] : s && TIP[s] }))

/* ---------- after login: mood, videos, deals, doctors ---------- */
export const MOOD = {
  good: { face: '😊', label: 'Good', say: 'Good to know you are in a great mood. Let us show you some Amazing deals.' },
  unsure: { face: '🤔', label: 'Not sure', say: 'Is there anything we can do to help? You can chat with us.' },
  bad: { face: '😢', label: 'Bad', say: 'Let us help improve your mood. Do you want to continue?' },
}
// Clean, light comedy and gentle satire that doesn't make fun of women. Each opens a YouTube search,
// so a removed video never leaves a dead link. [title, what it is, search, emoji, tint]
const YT = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q)
export const VIDEOS = [
  ['Mr Bean', 'Silly, silent and safe for everyone', 'Mr Bean official funny clips', '🧸', 'sun'],
  ['Taarak Mehta Ka Ooltah Chashmah', 'Family sitcom from Gokuldham Society', 'Taarak Mehta Ka Ooltah Chashmah funniest scenes', '🏘️', 'mint'],
  ['Panchayat', 'Gentle village comedy', 'Panchayat web series funny scenes', '🌾', 'blush'],
  ['Yes Minister', 'Classic satire on government red tape', 'Yes Minister best scenes', '🏛️', 'sky'],
  ['Jaane Bhi Do Yaaro', 'Satire on corruption, a Hindi classic', 'Jaane Bhi Do Yaaro funny scenes', '🎬', 'sun'],
  ['Charlie Chaplin', 'Old-school slapstick', 'Charlie Chaplin funniest scenes', '🎩', 'mint'],
  ['Shaun the Sheep', 'Farmyard chaos, no words needed', 'Shaun the Sheep official full episodes', '🐑', 'blush'],
  ['Funny animals', 'Cats and dogs being ridiculous', 'funny cats and dogs compilation', '🐶', 'sky'],
].map(([t, k, q, e, c]) => ({ t, k, url: YT(q), e, c }))

// Amazon India deals and searches. No prices: they change on Amazon all the time.
const AMZ = q => 'https://www.amazon.in/s?k=' + encodeURIComponent(q)
export const DEALS = [
  ['Today’s Deals', 'Every offer on Amazon today', 'https://www.amazon.in/deals', '🏷️', 'sun'],
  ['Period comfort', 'Heating pads and hot water bags', AMZ('heating pad for period cramps'), '🔥', 'blush'],
  ['Self-care', 'Skin care, bath and body', AMZ('self care gift set for women'), '🧴', 'mint'],
  ['Books that lift you', 'Feel-good reads and bestsellers', AMZ('feel good books bestsellers'), '📚', 'sky'],
  ['Yoga and fitness', 'Mats, bands and light weights', AMZ('yoga mat and fitness accessories for women'), '🧘‍♀️', 'mint'],
  ['Herbal teas', 'Chamomile, tulsi and more', AMZ('herbal tea chamomile tulsi'), '🍵', 'sun'],
  ['Journals', 'Gratitude and mood journals', AMZ('gratitude journal'), '📓', 'blush'],
  ['Water bottles', 'Keep a bottle close all day', AMZ('insulated water bottle'), '💧', 'sky'],
].map(([t, k, url, e, c]) => ({ t, k, url, e, c }))

// Sample doctors for the prototype. Not real people: no booking is sent anywhere.
// days: 0 is Sunday. All slots are local times.
export const SLOTS = ['10:00', '11:00', '12:30', '16:00', '17:30', '19:00']
export const DOCTORS = [
  ['Dr Sarin', 'Gynaecologist', 14, 'Hindi, English', 'Andheri West, Mumbai', 800, [1, 2, 3, 4, 5, 6], 'Irregular periods, PCOS and planning a pregnancy.'],
  ['Dr Sohan', 'Endocrinologist', 11, 'Hindi, English, Marathi', 'Bandra, Mumbai', 900, [1, 3, 5], 'Hormones, thyroid and insulin resistance.'],
  ['Dr Himanshi', 'Gynaecologist', 9, 'Hindi, English, Punjabi', 'Karol Bagh, Delhi', 700, [1, 2, 4, 5, 6], 'Painful or heavy periods and contraception.'],
  ['Dr Vikas', 'Dermatologist', 12, 'Hindi, English', 'Sector 18, Noida', 650, [2, 3, 4, 6], 'Acne, unwanted hair growth and hair thinning.'],
  ['Dr Keerthi', 'Gynaecologist', 16, 'Tamil, English, Telugu', 'T. Nagar, Chennai', 850, [1, 2, 3, 4, 5], 'PCOS, fertility and pregnancy care.'],
  ['Dr Anil', 'General physician', 20, 'Hindi, English, Bengali', 'Salt Lake, Kolkata', 500, [1, 2, 3, 4, 5, 6], 'Everyday health, blood tests and check-ups.'],
  ['Dr Abhinav', 'Psychiatrist', 8, 'Hindi, English', 'Koramangala, Bengaluru', 1000, [1, 2, 4, 5], 'Low mood, anxiety and sleep problems.'],
  ['Dr Deepak', 'Dietitian', 10, 'Hindi, English, Gujarati', 'Navrangpura, Ahmedabad', 600, [1, 3, 4, 6], 'Food plans for PCOS, weight and blood sugar.'],
  ['Dr Osho', 'Clinical psychologist', 7, 'Hindi, English', 'Kothrud, Pune', 900, [2, 3, 5, 6], 'Talking therapy for stress and body image.'],
  ['Dr Sonam', 'Gynaecologist', 13, 'Hindi, English, Nepali', 'Rajpur Road, Dehradun', 750, [1, 2, 3, 5, 6], 'Period problems from teens to menopause.'],
  ['Dr Aparimay', 'Endocrinologist', 15, 'Hindi, English, Kannada', 'Jayanagar, Bengaluru', 950, [1, 2, 3, 4], 'Diabetes, PCOS and hormone tests.'],
].map(([name, spec, years, langs, place, fee, days, about]) => ({ name, spec, years, langs, place, fee, days, about }))

// The chat's opening line, and quick starts for a blank chat.
// Phase 3: the greeting when the chat is opened from "Want to discuss something".
export const CHAT_HELLO = 'Hi, I’m Your Companion. What would you like to talk about today? I can help with your body, your mind and your periods. Take your time: this chat isn’t saved.'
export const CHAT_STARTS = ['My period is late', 'I feel low and tired', 'Is my bleeding normal?', 'How can I sleep better?']
// Words that mean someone may be in danger. The page then puts the helpline first.
export const CRISIS = /\b(suicid\w*|kill (my ?self|me)|end (my|it all)|want to die|self[- ]?harm|hurt(ing)? myself|cut(ting)? myself|no reason to live|marna chahti|jeena nahi)\b/i

/* ---------- Phase 2: tracking the cycle ---------- */
export const CYCLE = {
  expert: 'We’d appreciate it if you could follow up with an expert. We can help you book an appointment with a doctor on Companion+.',
  irregular: (lo, hi) => `The gaps between your periods range from ${lo} to ${hi} days. A difference of more than 10 days means your cycle is irregular.`,
  long: (avg, top) => `On average, your periods start ${avg} days apart. That is longer than the usual 21 to ${top} days.`,
  short: avg => `On average, your periods start ${avg} days apart. That is shorter than the usual 21 days.`,
  regular: 'Your cycle looks regular: the gaps are within the usual range and stay within 10 days of each other.',
  late: n => `Your period is ${n} days later than usual. If there’s any chance you could be pregnant, take a home pregnancy test. If it’s negative and your period still hasn’t come, please see a doctor.`,
  horm: 'Hormonal contraception, pregnancy or breastfeeding change your cycle, so these numbers may not mean much right now.',
}
// The doctors shown from "Book a doctor" on the cycle page.
export const CYCLE_DOCTORS = ['Gynaecologist', 'Endocrinologist']
