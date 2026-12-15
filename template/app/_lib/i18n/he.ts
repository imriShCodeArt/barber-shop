/** Hebrew (he-IL) message catalog. */
export const he = {
  meta: {
    defaultTitle: 'אתר תורים',
    titleTemplate: '%s · אתר תורים',
    description: 'גלה שירותים, הזמן ונהל תורים, או היכנס לסביבת הצוות.',
  },
  locale: {
    label: 'בחר שפה',
    current: 'עברית',
    switchTo: 'English',
    // typed as Locale (not literal) so the English catalog can use 'he'
    switchToLocale: 'en' as import('@/config').Locale,
  },
  nav: {
    home: 'דף הבית',
    services: 'שירותים',
    book: 'הזמנה',
    appointments: 'התורים שלי',
    signIn: 'כניסה',
    yourAccount: 'החשבון שלי',
    footerTagline: 'גלה שירותים ונהל תורים אונליין.',
    footerNavLabel: 'ניווט תחתון',
  },
  home: {
    eyebrow: (name: string) => `ברוכים הבאים ל${name}`,
    hero: 'התור הבא שלך, בפשטות.',
    heroDescription: (name: string) =>
      `גלה את שירותי ${name}, מצא זמן שמתאים לך והזמן אונליין כשאתה מוכן.`,
    heroDescriptionNotReady:
      'גלה שירותים והזמן תור אונליין לאחר השלמת הגדרת העסק.',
    bookCta: 'הזמנת תור',
    staffSignIn: 'כניסת צוות',
    exploreServices: 'גלה שירותים',
    planCard: {
      eyebrow: 'תכנן בקצב שלך',
      servicesAvailable: (n: number) =>
        n === 1 ? 'שירות אחד זמין' : `${n} שירותים זמינים`,
      localTime: 'שעון מקומי',
      bookingTimes: 'זמני התור מוצגים בבירור לפני האישור.',
      guestOrAccount: 'אורח או חשבון',
      guestOrAccountDesc: 'הזמן כמו שנוח לך ונהל תורים מאושרים אונליין.',
    },
    servicesSection: {
      eyebrow: 'שירותים',
      title: 'בחר מה שמתאים לך',
      subtitle: 'השווה משך זמן ומחיר לפני ההזמנה.',
      duration: 'משך זמן',
      price: 'מחיר',
      teamCount: (n: number) =>
        n === 1 ? 'זמין עם איש צוות אחד.' : `זמין עם ${n} אנשי צוות.`,
      bookService: (name: string) => `הזמן ${name}`,
      notReady: {
        title: 'שירותים יגיעו בקרוב',
        description: 'העסק לא סיים לפרסם את השירותים שלו עדיין.',
        action: 'כניסת צוות',
      },
      empty: {
        title: 'אין שירותים זמינים אונליין',
        description: 'אנא בדוק שוב מאוחר יותר.',
      },
    },
    howItWorks: {
      eyebrow: 'איך זה עובד',
      title: 'דרך ברורה מגלישה להזמנה',
      subtitle: 'קח את הזמן לגלות. ההזמנה מתחילה רק כשאתה בוחר.',
      steps: [
        {
          num: '01',
          title: 'גלה את השירותים',
          desc: 'השווה מה שזמין, כולל משך זמן ומחיר.',
        },
        {
          num: '02',
          title: 'בחר את התור שלך',
          desc: 'בחר איש צוות, יום ושעה מקומית זמינה.',
        },
        {
          num: '03',
          title: 'שמור על שליטה',
          desc: 'סקור לפני האישור, ואז נהל את התור שלך אונליין.',
        },
      ],
    },
    cta: {
      eyebrow: 'מוכן כשאתה מוכן',
      titleReady: 'מצא זמן שמתאים ליום שלך.',
      titleNotReady: 'ההזמנה אונליין תהיה זמינה בקרוב.',
      descAccount: 'הזמן ביקור נוסף או חזור לתורים הקרובים שלך.',
      descGuest: 'המשך כאורח, או היכנס כדי לשמור תורים עתידיים ביחד.',
      startBooking: 'התחל הזמנה',
      viewAppointments: 'הצג תורים',
      signIn: 'כניסה',
    },
    layouts: {
      solo: {
        eyebrow: 'עסק יחיד',
        hero: (name: string) => `הזמנה אצל ${name}`,
        heroSeveral: (business: string) => business,
        description: (business: string) =>
          `התורים ב${business} הם אצל המטפל. בחרו שירות כדי לראות זמן.`,
        several:
          'יותר מאדם אחד יכול לקבל את התור. אפשר לבחור עם מי במהלך ההזמנה.',
        practitioners: 'המטפל',
      },
      team: {
        eyebrow: 'סטודיו צוות',
        hero: 'הצוות',
        description: (business: string) =>
          `הזמינו שירות ב${business}, או התחילו ממישהו בצוות. שני המסלולים מגיעים לאותה סקירה.`,
        practitioners: 'נותני שירות',
        bookWith: (name: string) => `הזמנה עם ${name}`,
      },
      desk: {
        eyebrow: 'קבלה',
        hero: 'הפתיחה הבאה',
        description: (business: string) =>
          `בחרו שירות ב${business} וקחו את הזמן הפנוי המוקדם ביותר. לכל זמן יש שם של נותן שירות.`,
      },
    },
  },
  auth: {
    tagline: 'התורים שלך, במקום אחד',
    benefits: [
      'הזמן כאורח או עם חשבון.',
      'צפה ושנה תורים קרובים.',
      'התאמה של אימייל או טלפון אינה מוסיפה תור אורח. אפשר לשמור תור באמצעות הקישור הפרטי שלו.',
    ],
    signIn: {
      pageTitle: 'כניסה',
      panelTitle: 'כניסה לחשבון',
      panelDescription: 'הכנס אימייל וסיסמה לחשבון שלך.',
      title: 'ברוך שובך',
      description:
        'היכנס לצפות בתורים קרובים או לפתוח את סביבת הצוות אם הבעלים אישר לך גישה.',
      noAccount: 'אין חשבון עדיין?',
      createOne: 'צור חשבון',
      bookAsGuest: 'הזמן כאורח',
    },
    signUp: {
      pageTitle: 'יצירת חשבון',
      panelTitle: 'יצירת חשבון',
      panelDescription: 'הכנס אימייל ובחר סיסמה עם לפחות שמונה תווים.',
      title: 'שמור תורים עתידיים ביחד',
      description:
        'חשבון נותן לך מקום אחד לצפות ולנהל תורים שהזמנת כשהיית מחובר.',
      haveAccount: 'כבר יש לך חשבון?',
      signIn: 'כניסה',
      bookAsGuest: 'הזמן כאורח',
    },
    ownerSetup: {
      pageTitle: 'הגדרת סיסמה',
      title: 'הגדרת סיסמה',
      description:
        'קבע סיסמה עבור החשבון הראשי. קישור זה תקף לשימוש חד-פעמי בלבד.',
    },
    fields: {
      email: 'אימייל',
      password: 'סיסמה',
      repeatPassword: 'חזור על הסיסמה',
      passwordNote: (min: number, max: number) => `${min} עד ${max} תווים.`,
      signIn: 'כניסה',
      signingIn: 'מתחבר…',
      createAccount: 'צור חשבון',
      creatingAccount: 'יוצר חשבון…',
      setPassword: 'הגדר סיסמה',
      settingPassword: 'מגדיר סיסמה…',
      passwordMinNote: (min: number) => `לפחות ${min} תווים.`,
      ownerSetupLoading: 'טוען טופס הגדרת בעלים…',
      ownerSetupNoScript: 'אפשר JavaScript כדי לפתוח את קישור ההגדרה.',
      ownerSetupMissingToken: 'פתח את קישור הגדרת הבעלים המלא מהמפעיל.',
      ownerSetupPrivateWarning:
        'שמור דף זה בפרטיות. אם הקישור פג, בקש מהמפעיל להנפיק קישור חדש.',
      ownerSetupAlreadySet: 'כבר הגדרת סיסמה?',
      signInLink: 'כניסה',
    },
  },
  booking: {
    pageTitle: 'הזמנת תור',
    eyebrow: 'הזמנה אונליין',
    titleWith: (name: string) => `הזמנה ב${name}`,
    titleFallback: 'הזמנה אונליין',
    description:
      'בחר שירות, איש צוות וזמן שמתאים לך. תוכל לסקור הכל לפני ההזמנה.',
    notReadyDescription: 'העסק לא סיים להגדיר תורים אונליין.',
    viewAppointments: 'הצג תורים',
    notReady: {
      title: 'ההזמנה אונליין אינה מוכנה עדיין',
      description: 'העסק צריך להשלים הגדרה לפני שלקוחות יכולים לבחור תור.',
      staffSignIn: 'כניסת צוות',
    },
    noServices: {
      title: 'אין שירותים זמינים להזמנה אונליין',
      description: 'אנא בדוק שוב מאוחר יותר או פנה לעסק ישירות.',
      viewAppointments: 'הצג תורים',
      returnHome: 'חזרה לדף הבית',
    },
    panel: {
      title: 'בחר את התור שלך',
      descriptionTimezone: (tz: string) =>
        `הזמנים מוצגים לפי ${tz}. הבחירות שלך נשמרות עד לאישור.`,
    },
    aside: {
      beforeTitle: 'לפני ההזמנה',
      tip1: 'מחירים ומשכי זמן מאושרים בעת ההזמנה.',
      tip2: 'ניתן לשנות את הבחירות לפני שליחה.',
      tipAccount: 'תור זה יופיע בחשבון שלך.',
      tipGuest: 'אורחים מקבלים קישור ניהול פרטי לאחר ההזמנה.',
      comeBackTitle: 'צריך לחזור מאוחר יותר?',
      comeBackAccountPre: 'התורים המאושרים שלך תמיד זמינים מ',
      comeBackAccountLink: 'החשבון שלך',
      comeBackAccountPost: '.',
      comeBackGuestPre: 'ניתן להזמין ללא חשבון, או ',
      comeBackGuestLink: 'ליצור חשבון',
      comeBackGuestPost: ' לשמור תורים עתידיים ביחד.',
    },
  },
  bookingForm: {
    progress: {
      label: 'התקדמות ההזמנה',
      step: (position: number, total: number) =>
        `שלב ${position} מתוך ${total}`,
      complete: 'הושלם',
      current: 'נוכחי',
      steps: [
        { label: 'שירות', description: 'מה תרצה להזמין?' },
        { label: 'צוות', description: 'עם מי תרצה?' },
        { label: 'שעה', description: 'בחר יום ושעה.' },
        { label: 'סקירה', description: 'הוסף פרטים ואשר.' },
      ],
    },
    pickers: {
      service: 'שירות',
      staff: 'איש צוות',
      day: 'יום',
      time: 'שעה',
      timeZoneNote: (tz: string) =>
        `הימים והשעות מוצגים לפי אזור הזמן של העסק (${tz}).`,
      loading: 'טוען את השעות הפנויות…',
      empty: 'אין שעות פנויות ביום זה. נסה יום אחר.',
      available: (n: number) =>
        n === 1 ? 'שעה אחת פנויה.' : `${n} שעות פנויות.`,
    },
    contact: {
      legend: 'הפרטים שלך',
      name: 'שם',
      email: 'אימייל',
      phone: 'טלפון',
      note: 'הזן כתובת אימייל, מספר טלפון, או את שניהם.',
      accountNote: 'התור יישמר בחשבון שלך.',
    },
    summary: {
      title: 'סקירת התור שלך',
      with: (service: string, staff: string) => `${service} עם ${staff}`,
      at: 'בשעה',
      separator: ' · ',
    },
    withProvider: (name: string) => `התור אצל ${name}`,
    submit: 'אשר תור',
    submitting: 'מאשר…',
    contactRequired:
      'הכנס כתובת אימייל או מספר טלפון, על מנת שנוכל ליצור אתך קשר.',
    noConnection: 'לא ניתן להגיע לשרת. בדוק את החיבור שלך ונסה שוב.',
    confirmed: {
      title: 'התור שלך הוזמן',
      description: 'סקור את הפרטים המאושרים. ניתן לנהל את התור ללא פנייה לעסק.',
      guestLinkNote:
        'שמור קישור פרטי זה. כל מי שיש לו את הקישור יכול לשנות או לבטל תור זה. הוא אינו נוסף לחשבון אלא אם שומרים אותו מהקישור.',
      manage: 'ניהול תור',
      bookAnother: 'הזמן תור נוסף',
      viewAll: 'צפה בכל התורים',
    },
  },
  account: {
    pageTitle: 'החשבון שלך',
    eyebrow: 'חשבון לקוח',
    title: 'התורים שלך',
    description: (email: string) =>
      `מחובר כ-${email}. נהל ביקורים מאושרים או התחל הזמנה חדשה.`,
    book: 'הזמנת תור',
    upcoming: {
      title: 'תורים קרובים',
      description: 'תורים מאושרים מופיעים כאן עד לשעת התחלתם.',
      manage: 'ניהול תור',
      empty: {
        title: 'אין לך תורים קרובים',
        description:
          'תור שהוזמן כשהחשבון מחובר מופיע כאן. תור אורח מופיע אחרי ששומרים אותו עם הקישור הפרטי.',
        find: 'מצא תור',
      },
    },
    details: {
      title: 'פרטי חשבון',
      email: 'אימייל',
      accountId: 'מזהה חשבון',
      accountIdNote: 'שתף זאת רק עם בעל עסק שמעניק גישת צוות.',
    },
    signOut: 'התנתקות',
    staffArea: 'אזור צוות',
    asideLabel: 'אפשרויות חשבון',
    claim: {
      title: 'שמירת תור אורח',
      description:
        'הדבק את הקישור הפרטי מאישור ההזמנה. התאמה של אימייל או טלפון אינה שומרת תור.',
      label: 'קישור פרטי',
      submit: 'שמור בחשבון זה',
      saving: 'שומר…',
      saved: 'התור נשמר בחשבון שלך.',
      invalid: 'הדבק את הקישור הפרטי המלא מאישור ההזמנה.',
    },
  },
  manage: {
    loading: 'טוען תור…',
    tryAgain: 'נסה שוב',
    unavailableTitle: 'התור אינו זמין',
    reschedule: {
      title: 'שינוי מועד תור',
      noStaff: 'לא ניתן לשנות מועד לשירות זה אונליין כרגע.',
      srLegend: 'בחר איש צוות ויום',
      staffMember: 'איש צוות',
      newDay: 'יום חדש',
      timeZoneNote: (tz: string) =>
        `ימים ושעות הם לפי אזור הזמן של העסק (${tz}).`,
      showTimes: 'הצג שעות פנויות',
      newTime: 'שעה חדשה',
      selectTime: 'בחר שעה',
      save: 'שמור שעה חדשה',
      loadingTimes: 'טוען שעות פנויות…',
      ready: 'שעות פנויות מוכנות.',
      noTimes: 'אין שעות פנויות ביום זה. נסה יום אחר.',
    },
    cancel: {
      button: 'ביטול תור',
      confirmTitle: 'אישור ביטול',
      confirmText: 'לבטל את התור? לא ניתן לשחזר פעולה זו.',
      keep: 'שמור על התור',
      confirm: 'אשר ביטול',
    },
    rescheduled: 'מועד התור שלך שונה.',
    cancelled: 'התור שלך בוטל.',
    claim: {
      save: 'שמור בחשבון שלי',
      confirmTitle: 'שמירת התור',
      confirmText:
        'לשמור את התור הזה בחשבון המחובר? המחיר, משך הזמן והשעה נשארים כפי שהוזמנו.',
      confirm: 'שמור את התור',
      dismiss: 'לא עכשיו',
      saved: 'התור נשמר בחשבון שלך.',
      signIn:
        'התחבר כדי לשמור את התור בחשבון, ואז הדבק את הקישור הפרטי בעמוד החשבון.',
      signInAction: 'כניסה',
    },
  },
  staff: {
    navigationLabel: 'סביבת צוות',
    utilities: {
      account: 'חשבון',
      website: 'אתר',
      bookingPage: 'עמוד הזמנה',
    },
    nav: {
      schedule: 'לוח זמנים',
      settings: 'הגדרות',
      layout: 'פריסה',
      access: 'גישה',
    },
    pageDescriptions: {
      schedule: 'נהל את היום, צור תורים ופעל על שינויי לוח הזמנים.',
      settings: 'שמור שירותים, צוות וזמינות מעודכנים.',
      layout: 'בחרו איך אתר הלקוחות וסביבת העבודה מוצגים.',
      access: 'שלוט במי שיכול להתחבר לסביבת הניהול.',
    },
    management: 'סביבת עבודה',
    schedule: {
      pageTitle: 'לוח זמנים',
      allTimesIn: (tz: string) => `כל הזמנים מוצגים לפי ${tz}.`,
      appointments: 'תורים',
      showing: 'מציג',
      allStaff: 'כל הצוות',
      selectedStaff: 'צוות נבחר',
      timezone: 'אזור זמן עסקי',
      prevDay: 'יום קודם',
      today: 'היום',
      nextDay: 'יום הבא',
      count: (n: number) => `${n} ${n === 1 ? 'תור' : 'תורים'}`,
      dayLabel: 'יום',
      staffLabel: 'איש צוות',
      showSchedule: 'הצג לוח זמנים',
      empty: 'אין תורים התואמים ליום ולסינון הצוות.',
      phone: (phone: string) => `טלפון: ${phone}`,
      email: (email: string) => `אימייל: ${email}`,
      reschedule: 'שינוי מועד',
      newStartTime: 'שעת התחלה חדשה',
      saveTime: 'שמור שעה חדשה',
      cancel: 'ביטול תור',
      markCompleted: 'סמן כהושלם',
      markNoShow: 'סמן כלא הגיע',
      showTodayAll: 'הצג היום לכל הצוות',
      setup: {
        title: 'הגדר עסק להתחיל לקבל תורים',
        openSettings: 'פתח הגדרות עסק',
      },
    },
    walkIn: {
      title: 'הזמנת תור טלפוני / עמידה',
      description: (tz: string) =>
        `הכנס שעת התחלה לפי ${tz}. נדרש מספר טלפון או אימייל.`,
      serviceAndStaff: 'שירות ואיש צוות',
      choose: 'בחר שירות ואיש צוות',
      with: (service: string, staff: string) => `${service} עם ${staff}`,
      startTime: 'שעת התחלה',
      customerName: 'שם הלקוח',
      customerPhone: 'טלפון הלקוח',
      customerEmail: 'אימייל הלקוח',
      submit: 'הזמן תור',
      emptyBefore: 'הוסף שירות מוצע ושייך אותו לאיש צוות פעיל שניתן להזמין ב',
      emptyLink: 'הגדרות',
      emptyAfter: ' כדי לקבל תורים.',
    },
    settings: {
      pageTitle: 'הגדרות עסק',
      title: 'הגדרות עסק',
      sections: {
        business: 'עסק',
        services: 'שירותים',
        team: 'צוות ושעות',
        availability: 'חופשות וסגירות',
      },
    },
    access: {
      pageTitle: 'גישת צוות',
      title: 'גישת צוות',
      existingTitle: 'חשבונות עם גישה',
      existingDesc:
        'בעלים יכולים לנהל גישת צוות כמו גם תורים והגדרות. לעסק חייב להיות לפחות בעל אחד.',
      noAccess: 'לא מופיעה גישת צוות.',
      owner: 'בעלים',
      staffBadge: 'צוות',
      you: ' (אתה)',
      accountId: 'מזהה חשבון:',
      reviewRemoval: 'סקור הסרה',
      revokeNote: (name: string) =>
        `הסר גישת ניהול עבור ${name}. החשבון שלהם יישאר זמין לתורי לקוחות.`,
      revoke: 'שלול גישה',
      grantTitle: 'העניק גישה לחשבון קיים',
      grantDesc: 'בקש מהאדם להירשם ולשתף את מזהה החשבון המוצג בדף החשבון שלו.',
      grantWarning:
        'הענקת גישה מאפשרת לחשבון זה לנהל את כל התורים והגדרות העסק. בעלים יכולים גם לנהל גישת צוות.',
      noStaffPre: 'הוסף איש צוות ב',
      noStaffLink: 'הגדרות',
      noStaffPost: ' לפני הענקת גישה.',
      accountIdLabel: 'מזהה חשבון',
      staffMemberLabel: 'איש צוות',
      chooseStaff: 'בחר איש צוות',
      roleLabel: 'תפקיד',
      staffRole: 'צוות',
      ownerRole: 'בעלים',
      grant: 'העניק גישה',
    },
    denied: {
      title: 'אזור צוות',
      noAccess: {
        title: 'אין גישת צוות',
        description:
          'בקש מהבעלים לאפשר גישה לחשבון קיים זה. ההרשמה אינה יוצרת גישת צוות.',
      },
      ownerOnly: {
        title: 'נדרשת גישת בעלים',
        description: 'רק בעלים יכולים לאפשר או לשלול גישת צוות.',
      },
      layout: {
        title: 'נדרשת גישת בעלים',
        description: 'רק בעלים יכולים לבחור את פריסת האתר.',
      },
      return: 'חזרה לחשבון שלך',
    },
    layouts: {
      solo: {
        title: 'היום שלך',
        description:
          'לוח הזמנים הוא סדר היום של המטפל. ההזמנה והנוכחות משתמשות בקו הבסיס העובד.',
      },
      team: {
        title: 'יום הצוות',
        description:
          'היום המשותף מציג את הצוות. סננו לנותן שירות אחד כדי לראות את הביקורים שלו.',
      },
      desk: {
        title: 'קבלה',
        description:
          'הביקורים של היום נמצאים כאן עבור הסגל, כולל הזמנה טלפונית או מהדלפק.',
      },
    },
    presentation: {
      pageTitle: 'פריסת האתר',
      title: 'בחירת פריסה',
      description:
        'הבחירה חלה על כל העסק. אפשר לשנות אותה אחר כך. שמות הדוגמה נשארים בתצוגה המקדימה ואינם נשמרים כעסק שלכם.',
      questionsLabel: 'איך לבחור',
      questionBooking: 'האם לקוחות מגיעים לאדם מסוים או לפתיחה הבאה?',
      questionSchedule: 'מי מנהל את סדר היום?',
      exampleLabel: 'תצוגה לדוגמה',
      customerPreview: 'אתר לקוחות',
      staffPreview: 'יום צוות',
      fitLabel: 'למי זה מתאים',
      statusLabel: 'מצב השלמה',
      baselineReady:
        'הזמנת הבסיס ולוח הזמנים של הצוות מוכנים, לפי נתוני העסק שהוגדרו.',
      useThis: 'בחרו פריסה זו',
      current: 'הבחירה הנוכחית',
      chooseError: 'בחרו עסק יחיד, סטודיו צוות או קבלה.',
      templates: {
        'solo-practice': {
          name: 'עסק יחיד',
          fit: 'מטפל שמנהל את היומן של עצמו. מספר האנשים הוא רק כיוון.',
          customer: 'Example Practice',
          practitioner: 'Practitioner A',
          service: 'Consultation',
          staffScene: 'היום של המטפל, עם תורים קרובים ושעות עבודה.',
          specializedPreview:
            'דילוג על בחירת נותן שירות מיותרת ופריסת סדר היום האישי עדיין בתצוגה מקדימה.',
        },
        'team-studio': {
          name: 'סטודיו צוות',
          fit: 'לקוחות בוחרים בין נותני שירות, והצוות חולק יום אחד.',
          customer: 'Example Studio',
          practitioner: 'Provider A',
          service: 'Service A',
          staffScene: 'יום משותף עם סינון לנותן שירות אחד.',
          specializedPreview:
            'הזמנה לפי שירות או נותן שירות, היום המשותף וניהול התורים מוכנים.',
        },
        'front-desk': {
          name: 'קבלה',
          fit: 'העסק מתאם את הפתיחה הבאה על פני סגל.',
          customer: 'Example Centre',
          practitioner: 'Provider A',
          service: 'Service A',
          staffScene: 'יום קבלה עמוס לסגל גדול יותר.',
          specializedPreview:
            'הפתיחות המוקדמות ביותר ויום הקבלה הגדול עדיין בתצוגה מקדימה.',
        },
      },
    },
    actionSuccess: {
      saveBusiness: 'הגדרות העסק נשמרו.',
      saveService: 'השירות נשמר.',
      saveStaff: 'פרטי הצוות והשיוכים לשירותים נשמרו.',
      replaceHours: 'שעות שבועיות נשמרו.',
      addBlock: 'חופשה או סגירה נוספה.',
      removeBlock: 'חופשה או סגירה הוסרה.',
      grantAccess: 'גישת צוות נשמרה.',
      revokeAccess: 'גישת צוות שוללה.',
      book: 'תור הוזמן.',
      reschedule: 'תור שונה.',
      updateStatus: 'סטטוס תור עודכן.',
    },
  },
  errors: {
    noConnection: 'לא ניתן להגיע לשרת. בדוק את החיבור שלך ונסה שוב.',
    unexpected: 'משהו השתבש. אנא נסה שוב.',
    notBookable: 'לא ניתן להזמין שירות זה עם איש צוות זה. בחר שירות שוב.',
    validDate: 'בחר תאריך תקין.',
    signInExpired: 'ההתחברות שלך פגה. טען את הדף מחדש לפני ההזמנה.',
    contactRequired: 'הכנס שם ואימייל תקין או מספר טלפון.',
    slotTaken: 'מישהו זה עתה הזמין את השעה הזו. בחר שעה אחרת.',
    slotUnavailable: 'שעה זו לא ניתנת להזמנה עוד. בחר שעה אחרת.',
    tokenExpired: 'ניסיון ההזמנה פג. שלח שוב להמשך.',
    duplicateBooking:
      'לא ניתן לאמת ניסיון הזמנה זה. בדוק תורים לפני הזמנה נוספת.',
    appointmentDenied:
      'תור זה אינו זמין. בדוק את הקישור הפרטי שלך או היכנס לחשבון שהזמין אותו.',
    visitNotSaved: 'לא ניתן לשמור תור זה בחשבון זה.',
    choiceUnavailable: 'הבחירה אינה זמינה עוד. בדוק שעות פנויות ובחר שוב.',
    appointmentChanged:
      'לא ניתן לשנות תור זה עוד. טען את הדף מחדש לפרטים עדכניים.',
    chooseValidSlot: 'בחר איש צוות, תאריך ושעה תקינים.',
    sessionEnded: 'ההפעלה שלך הסתיימה. התחבר מחדש להמשך.',
    incorrectCredentials: 'אימייל או סיסמה שגויים.',
    emailTaken: 'חשבון עם אימייל זה כבר קיים. התחבר במקום.',
    hoursConflict: 'שנה מועד או בטל תורים מושפעים לפני שינוי לוח הזמנים.',
    timeOverlap: 'שעה זו חופפת לתור, חופשה או סגירה אחרת.',
    outsideHours:
      'התור ייפול מחוץ לשעות עבודה או יחפוף להפסקה, חופשה או סגירה.',
    ambiguousTime: 'שעה זו עמומה בגלל שינוי שעון. בחר שעה אחרת.',
    pastTime: 'בחר שעה שטרם עברה.',
    unavailableTime: 'שעה זו אינה זמינה. בחר שעה אחרת.',
  },
  format: {
    duration: {
      minutes: (n: number) => `${n} דק׳`,
      hours: (n: number) => `${n} ש׳`,
      hoursMinutes: (h: number, m: number) => `${h} ש׳ ${m} דק׳`,
    },
  },
  appointmentDetails: {
    service: 'שירות',
    staff: 'עם',
    day: 'יום',
    time: 'שעה',
    duration: 'משך',
    price: 'מחיר',
    status: 'סטטוס',
    timeRange: (start: string, end: string) => `${start} עד ${end}`,
  },
  appointmentStatus: {
    confirmed: 'מאושר',
    cancelled: 'בוטל',
    completed: 'הושלם',
    'no-show': 'לא הגיע',
  },
};

export type Messages = typeof he;
