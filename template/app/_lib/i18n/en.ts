import type { Messages } from './he';

/** English (en-GB) message catalog. Must satisfy the same shape as `he`. */
export const en: Messages = {
  meta: {
    defaultTitle: 'Appointment website',
    titleTemplate: '%s · Appointment website',
    description:
      'Explore services, book and manage appointments, or sign in to the staff workspace.',
  },
  locale: {
    label: 'Choose language',
    current: 'English',
    switchTo: 'עברית',
    switchToLocale: 'he',
  },
  nav: {
    home: 'Home',
    services: 'Services',
    book: 'Book',
    appointments: 'Appointments',
    signIn: 'Sign in',
    yourAccount: 'Your account',
    footerTagline: 'Explore services and manage appointments online.',
    footerNavLabel: 'Footer navigation',
  },
  home: {
    eyebrow: (name: string) => `Welcome to ${name}`,
    hero: 'Your next appointment, made simple.',
    heroDescription: (name: string) =>
      `Explore ${name}'s services, find a time that works for you and book online when you are ready.`,
    heroDescriptionNotReady:
      'Explore services and book an appointment online once this business has completed setup.',
    bookCta: 'Book an appointment',
    staffSignIn: 'Staff sign in',
    exploreServices: 'Explore services',
    planCard: {
      eyebrow: 'Plan at your pace',
      servicesAvailable: (n: number) =>
        n === 1 ? '1 service available' : `${n} services available`,
      localTime: 'Local time',
      bookingTimes: 'Appointment times are shown clearly before you confirm.',
      guestOrAccount: 'Guest or account',
      guestOrAccountDesc:
        'Book your way and manage confirmed appointments online.',
    },
    servicesSection: {
      eyebrow: 'Services',
      title: 'Choose what works for you',
      subtitle:
        'Compare the duration and price before entering the booking flow.',
      duration: 'Duration',
      price: 'Price',
      teamCount: (n: number) =>
        n === 1
          ? 'Available with 1 team member.'
          : `Available with ${n} team members.`,
      bookService: (name: string) => `Book ${name}`,
      notReady: {
        title: 'Services are coming soon',
        description:
          'This business has not finished publishing its online services yet.',
        action: 'Staff sign in',
      },
      empty: {
        title: 'No services are available online',
        description: 'Please check again later.',
      },
    },
    howItWorks: {
      eyebrow: 'How it works',
      title: 'A clear path from browsing to booked',
      subtitle:
        'Take your time exploring. Booking starts only when you choose it.',
      steps: [
        {
          num: '01',
          title: 'Explore the services',
          desc: 'Compare what is available, including duration and price.',
        },
        {
          num: '02',
          title: 'Choose your appointment',
          desc: 'Select a team member, day and available local time.',
        },
        {
          num: '03',
          title: 'Stay in control',
          desc: 'Review before confirming, then manage your appointment online.',
        },
      ],
    },
    cta: {
      eyebrow: 'Ready when you are',
      titleReady: 'Find a time that fits your day.',
      titleNotReady: 'Online booking will be available soon.',
      descAccount:
        'Book another visit or return to your upcoming appointments.',
      descGuest:
        'Continue as a guest, or sign in to keep future appointments together.',
      startBooking: 'Start booking',
      viewAppointments: 'View appointments',
      signIn: 'Sign in',
    },
    layouts: {
      solo: {
        eyebrow: 'Solo Practice',
        hero: (name: string) => `Book with ${name}`,
        heroSeveral: (business: string) => business,
        description: (business: string) =>
          `Appointments at ${business} are with the practitioner. Choose a service to see a time.`,
        several:
          'More than one person can take a booking. You can choose who during booking.',
        practitioners: 'Practitioner',
      },
      team: {
        eyebrow: 'Team Studio',
        hero: 'The team',
        description: (business: string) =>
          `Book a service at ${business}, or start from someone on the team. Both paths use the same booking.`,
        practitioners: 'Providers',
        bookWith: (name: string) => `Book with ${name}`,
      },
      desk: {
        eyebrow: 'Front Desk',
        hero: 'The next opening',
        description: (business: string) =>
          `Choose a service at ${business} and take the earliest time that works. Each time names the provider.`,
      },
    },
  },
  auth: {
    tagline: 'Your appointments, in one place',
    benefits: [
      'Book as a guest or with an account.',
      'View and change upcoming appointments.',
      'A matching email or phone does not add a guest visit. Save one with its private link.',
    ],
    signIn: {
      pageTitle: 'Sign in',
      panelTitle: 'Sign in',
      panelDescription: 'Enter the email and password for your account.',
      title: 'Welcome back',
      description:
        'Sign in to see upcoming appointments or open the staff workspace if an owner has granted you access.',
      noAccount: 'No account yet?',
      createOne: 'Create one',
      bookAsGuest: 'Book as a guest',
    },
    signUp: {
      pageTitle: 'Create an account',
      panelTitle: 'Create an account',
      panelDescription:
        'Enter your email and choose a password with at least eight characters.',
      title: 'Keep future appointments together',
      description:
        'An account gives you one place to view and manage appointments you book while signed in.',
      haveAccount: 'Already have an account?',
      signIn: 'Sign in',
      bookAsGuest: 'Book as a guest',
    },
    ownerSetup: {
      pageTitle: 'Set a password',
      title: 'Set a password',
      description:
        'Set a password for the owner account. This link is single-use only.',
    },
    fields: {
      email: 'Email',
      password: 'Password',
      repeatPassword: 'Repeat the password',
      passwordNote: (min: number, max: number) =>
        `Use ${min} to ${max} characters.`,
      signIn: 'Sign in',
      signingIn: 'Signing in…',
      createAccount: 'Create account',
      creatingAccount: 'Creating the account…',
      setPassword: 'Set password',
      settingPassword: 'Setting your password…',
      passwordMinNote: (min: number) => `At least ${min} characters.`,
      ownerSetupLoading: 'Loading the owner setup form…',
      ownerSetupNoScript: 'Enable JavaScript to open the owner setup link.',
      ownerSetupMissingToken:
        'Open the complete owner setup link from the operator.',
      ownerSetupPrivateWarning:
        'Keep this page private. If the link has expired, ask the operator to issue a new one.',
      ownerSetupAlreadySet: 'Already set your password?',
      signInLink: 'Sign in',
    },
  },
  booking: {
    pageTitle: 'Book an appointment',
    eyebrow: 'Online booking',
    titleWith: (name: string) => `Book with ${name}`,
    titleFallback: 'Online booking',
    description:
      'Choose a service, a team member and a time that works for you. You can review everything before booking.',
    notReadyDescription:
      'This business has not finished setting up online appointments.',
    viewAppointments: 'View your appointments',
    notReady: {
      title: 'Online booking is not ready yet',
      description:
        'The business needs to finish setup before customers can choose an appointment.',
      staffSignIn: 'Staff sign in',
    },
    noServices: {
      title: 'Nothing is available to book online',
      description: 'Please check again later or contact the business directly.',
      viewAppointments: 'View your appointments',
      returnHome: 'Return home',
    },
    panel: {
      title: 'Choose your appointment',
      descriptionTimezone: (tz: string) =>
        `Times are shown in ${tz}. Your choices stay visible until you confirm.`,
    },
    aside: {
      beforeTitle: 'Before you book',
      tip1: 'Prices and durations are confirmed when you book.',
      tip2: 'You can change your choices before submitting.',
      tipAccount: 'This appointment will appear in your account.',
      tipGuest: 'Guests receive a private management link after booking.',
      comeBackTitle: 'Need to come back later?',
      comeBackAccountPre:
        'Your confirmed appointments are always available from',
      comeBackAccountLink: 'your account',
      comeBackAccountPost: '.',
      comeBackGuestPre: 'You can book without an account, or ',
      comeBackGuestLink: 'create one',
      comeBackGuestPost: ' to keep future appointments together.',
    },
  },
  bookingForm: {
    progress: {
      label: 'Booking progress',
      step: (position: number, total: number) => `Step ${position} of ${total}`,
      complete: 'Complete',
      current: 'Current',
      steps: [
        { label: 'Service', description: 'What would you like to book?' },
        { label: 'Staff', description: 'Who would you like to see?' },
        { label: 'Time', description: 'Choose a day and start time.' },
        { label: 'Review', description: 'Add your details and confirm.' },
      ],
    },
    pickers: {
      service: 'Service',
      staff: 'Staff member',
      day: 'Day',
      time: 'Time',
      timeZoneNote: (tz: string) =>
        `Days and times are in the business's time zone (${tz}).`,
      loading: 'Loading the free times…',
      empty: 'No times are free on this day. Try another day.',
      available: (n: number) =>
        n === 1 ? '1 time available.' : `${n} times available.`,
    },
    contact: {
      legend: 'Your details',
      name: 'Name',
      email: 'Email',
      phone: 'Phone',
      note: 'Give an email address, a phone number, or both.',
      accountNote: 'This appointment will be saved to your account.',
    },
    summary: {
      title: 'Review your appointment',
      with: (service: string, staff: string) => `${service} with ${staff}`,
      at: 'at',
      separator: ' · ',
    },
    withProvider: (name: string) => `Booking with ${name}`,
    submit: 'Confirm appointment',
    submitting: 'Confirming…',
    contactRequired:
      'Enter an email address or a phone number, so that we can reach you.',
    noConnection:
      'Could not reach the server. Check your connection and try again.',
    confirmed: {
      title: 'Your appointment is booked',
      description:
        'Review the confirmed details below. You can manage the appointment without contacting the business.',
      guestLinkNote:
        'Save this private link. Anyone with the link can change or cancel this appointment. It is not added to an account unless you save it from this link.',
      manage: 'Manage appointment',
      bookAnother: 'Book another appointment',
      viewAll: 'View all appointments',
    },
  },
  account: {
    pageTitle: 'Your account',
    eyebrow: 'Customer account',
    title: 'Your appointments',
    description: (email: string) =>
      `Signed in as ${email}. Manage confirmed visits or start a new booking.`,
    book: 'Book an appointment',
    upcoming: {
      title: 'Upcoming appointments',
      description: 'Confirmed appointments appear here until their start time.',
      manage: 'Manage appointment',
      empty: {
        title: 'You have no upcoming appointments',
        description:
          'A visit booked while you are signed in appears here. A guest visit appears after you save it with its private link.',
        find: 'Find an appointment',
      },
    },
    details: {
      title: 'Account details',
      email: 'Email',
      accountId: 'Account ID',
      accountIdNote:
        'Share this only with a business owner who is granting staff access.',
    },
    signOut: 'Sign out',
    staffArea: 'Staff area',
    asideLabel: 'Account options',
    claim: {
      title: 'Save a guest visit',
      description:
        'Paste the private link from the booking confirmation. A matching email or phone number does not save a visit.',
      label: 'Private link',
      submit: 'Save to this account',
      saving: 'Saving…',
      saved: 'This visit is saved to your account.',
      invalid: 'Paste the full private link from the booking confirmation.',
    },
  },
  manage: {
    loading: 'Loading appointment…',
    tryAgain: 'Try again',
    unavailableTitle: 'Appointment unavailable',
    reschedule: {
      title: 'Reschedule appointment',
      noStaff: 'This service cannot currently be rescheduled online.',
      srLegend: 'Choose a staff member and day',
      staffMember: 'Staff member',
      newDay: 'New day',
      timeZoneNote: (tz: string) =>
        `Days and times are in the business's time zone (${tz}).`,
      showTimes: 'Show available times',
      newTime: 'New time',
      selectTime: 'Select a time',
      save: 'Save new time',
      loadingTimes: 'Loading the free times…',
      ready: 'Free times are ready.',
      noTimes: 'No times are free on this day. Try another day.',
    },
    cancel: {
      button: 'Cancel appointment',
      confirmTitle: 'Confirm cancellation',
      confirmText: 'Cancel this appointment? This cannot be undone.',
      keep: 'Keep appointment',
      confirm: 'Confirm cancellation',
    },
    rescheduled: 'Your appointment has been rescheduled.',
    cancelled: 'Your appointment has been cancelled.',
    claim: {
      save: 'Save to my account',
      confirmTitle: 'Save this visit',
      confirmText:
        'Save this visit to the signed-in account? The price, duration and time stay as booked.',
      confirm: 'Save this visit',
      dismiss: 'Not now',
      saved: 'This visit is saved to your account.',
      signIn:
        'Sign in to save this visit to an account, then paste the private link on the account page.',
      signInAction: 'Sign in',
    },
  },
  staff: {
    navigationLabel: 'Staff workspace',
    utilities: {
      account: 'Account',
      website: 'Website',
      bookingPage: 'Booking page',
    },
    nav: {
      schedule: 'Schedule',
      settings: 'Settings',
      layout: 'Layout',
      access: 'Access',
    },
    pageDescriptions: {
      schedule: 'Run the day, create appointments and act on schedule changes.',
      settings: 'Keep services, the team and availability up to date.',
      layout:
        'Choose how the customer website and this workspace are presented.',
      access: 'Control who can sign in to the management workspace.',
    },
    management: 'Management workspace',
    schedule: {
      pageTitle: 'Staff schedule',
      allTimesIn: (tz: string) => `All times are shown in ${tz}.`,
      appointments: 'Appointments',
      showing: 'Showing',
      allStaff: 'All staff',
      selectedStaff: 'Selected staff',
      timezone: 'Business time zone',
      prevDay: 'Previous day',
      today: 'Today',
      nextDay: 'Next day',
      count: (n: number) => `${n} ${n === 1 ? 'appointment' : 'appointments'}`,
      dayLabel: 'Day',
      staffLabel: 'Staff member',
      showSchedule: 'Show schedule',
      empty: 'No appointments match this day and staff filter.',
      phone: (phone: string) => `Phone: ${phone}`,
      email: (email: string) => `Email: ${email}`,
      reschedule: 'Reschedule',
      newStartTime: 'New start time',
      saveTime: 'Save new time',
      cancel: 'Cancel appointment',
      markCompleted: 'Mark completed',
      markNoShow: 'Mark no-show',
      showTodayAll: 'Show today for all staff',
      setup: {
        title: 'Set up the business to start taking appointments',
        openSettings: 'Open business settings',
      },
    },
    walkIn: {
      title: 'Book a phone or walk-in appointment',
      description: (tz: string) =>
        `Enter the start time in ${tz}. A phone number or email is required.`,
      serviceAndStaff: 'Service and staff member',
      choose: 'Choose a service and staff member',
      with: (service: string, staff: string) => `${service} with ${staff}`,
      startTime: 'Start time',
      customerName: 'Customer name',
      customerPhone: 'Customer phone',
      customerEmail: 'Customer email',
      submit: 'Book appointment',
      emptyBefore:
        'Add an offered service and assign it to an active, bookable staff member in ',
      emptyLink: 'settings',
      emptyAfter: ' to take bookings.',
    },
    settings: {
      pageTitle: 'Business settings',
      title: 'Business settings',
      sections: {
        business: 'Business',
        services: 'Services',
        team: 'Team and hours',
        availability: 'Time off and closures',
      },
    },
    access: {
      pageTitle: 'Staff access',
      title: 'Staff access',
      existingTitle: 'Accounts with access',
      existingDesc:
        'Owners can manage staff access as well as bookings and settings. The business must always have at least one owner.',
      noAccess: 'No staff access is listed.',
      owner: 'Owner',
      staffBadge: 'Staff',
      you: ' (you)',
      accountId: 'Account ID:',
      reviewRemoval: 'Review removal',
      revokeNote: (name: string) =>
        `Remove management access for ${name}. Their account remains available for customer appointments.`,
      revoke: 'Revoke access',
      grantTitle: 'Grant access to an existing account',
      grantDesc:
        'Ask the person to sign up and share the account ID shown on their account page.',
      grantWarning:
        'Granting access lets this account manage all appointments and business settings. Owners can also manage staff access.',
      noStaffPre: 'Add a staff member in ',
      noStaffLink: 'settings',
      noStaffPost: ' before granting access.',
      accountIdLabel: 'Account ID',
      staffMemberLabel: 'Staff member',
      chooseStaff: 'Choose a staff member',
      roleLabel: 'Role',
      staffRole: 'Staff',
      ownerRole: 'Owner',
      grant: 'Grant access',
    },
    denied: {
      title: 'Staff area',
      noAccess: {
        title: 'No staff access',
        description:
          'Ask the owner to grant access to this existing account. Signing up does not create staff access.',
      },
      ownerOnly: {
        title: 'Owner access required',
        description: 'Only an owner can grant or revoke staff access.',
      },
      layout: {
        title: 'Owner access required',
        description: 'Only an owner can choose the website layout.',
      },
      return: 'Return to your account',
    },
    layouts: {
      solo: {
        title: 'Your day',
        description:
          'The schedule is the practitioner’s agenda. Booking and attendance use the working baseline.',
      },
      team: {
        title: 'Team day',
        description:
          'The shared day lists the team. Filter to one provider to see their visits.',
      },
      desk: {
        title: 'Reception',
        description:
          'Today’s visits are here for the roster, including phone and walk-in booking.',
      },
    },
    presentation: {
      pageTitle: 'Website layout',
      title: 'Choose a layout',
      description:
        'This choice applies to the whole business. You can change it later. Example names stay in this preview and are not saved as your business.',
      questionsLabel: 'How to choose',
      questionBooking:
        'Do customers come for a particular person or the next opening?',
      questionSchedule: 'Who runs the daily schedule?',
      exampleLabel: 'Example preview',
      customerPreview: 'Customer website',
      staffPreview: 'Staff day',
      fitLabel: 'Who it suits',
      statusLabel: 'Completion',
      baselineReady:
        'Baseline booking and the staff schedule are ready, using your configured business.',
      useThis: 'Use this layout',
      current: 'Current choice',
      chooseError: 'Choose Solo Practice, Team Studio or Front Desk.',
      templates: {
        'solo-practice': {
          name: 'Solo Practice',
          fit: 'A practitioner running their own diary. Headcount is only a guide.',
          customer: 'Example Practice',
          practitioner: 'Practitioner A',
          service: 'Consultation',
          staffScene:
            'The practitioner’s day, with upcoming appointments and working hours.',
          specializedPreview:
            'Skipping a redundant provider choice and the personal agenda layout are still in preview.',
        },
        'team-studio': {
          name: 'Team Studio',
          fit: 'Customers choose among providers, and the team shares one day.',
          customer: 'Example Studio',
          practitioner: 'Provider A',
          service: 'Service A',
          staffScene: 'A shared day filtered to one provider.',
          specializedPreview:
            'Service and provider booking, the shared team day, and appointment management are ready.',
        },
        'front-desk': {
          name: 'Front Desk',
          fit: 'The business coordinates the next opening across a roster.',
          customer: 'Example Centre',
          practitioner: 'Provider A',
          service: 'Service A',
          staffScene: 'A busy reception day for a larger roster.',
          specializedPreview:
            'Earliest openings and the large reception day are still in preview.',
        },
      },
    },
    actionSuccess: {
      saveBusiness: 'Business settings saved.',
      saveService: 'Service saved.',
      saveStaff: 'Staff details and service assignments saved.',
      replaceHours: 'Weekly hours saved.',
      addBlock: 'Time off or closure added.',
      removeBlock: 'Time off or closure removed.',
      grantAccess: 'Staff access saved.',
      revokeAccess: 'Staff access revoked.',
      book: 'Appointment booked.',
      reschedule: 'Appointment rescheduled.',
      updateStatus: 'Appointment status updated.',
    },
  },
  errors: {
    noConnection:
      'Could not reach the server. Check your connection and try again.',
    unexpected: 'Something went wrong on our side. Please try again.',
    notBookable:
      'This service can no longer be booked with this staff member. Choose again.',
    validDate: 'Choose a valid date.',
    signInExpired: 'Your sign-in has expired. Reload the page before booking.',
    contactRequired:
      'Enter your name and a valid email address or phone number.',
    slotTaken: 'Someone has just booked that time. Choose another time.',
    slotUnavailable: 'That time can no longer be booked. Choose another time.',
    tokenExpired: 'This booking attempt expired. Submit again to continue.',
    duplicateBooking:
      'Could not verify this booking attempt. Check your appointments before booking again.',
    appointmentDenied:
      'This appointment is not available. Check your private link or sign in to the account that booked it.',
    visitNotSaved: 'This visit could not be saved to this account.',
    choiceUnavailable:
      'That choice is no longer available. Check the free times and choose again.',
    appointmentChanged:
      'This appointment can no longer be changed. Reload the page for the latest details.',
    chooseValidSlot: 'Choose a valid staff member, date and time.',
    sessionEnded: 'Your session has ended. Sign in again to continue.',
    incorrectCredentials: 'Incorrect email or password.',
    emailTaken: 'An account with this email already exists. Sign in instead.',
    hoursConflict:
      'Reschedule or cancel affected appointments before changing the schedule.',
    timeOverlap:
      'This time overlaps another appointment, time off or a closure.',
    outsideHours:
      'The appointment would fall outside working hours or overlap a break, time off or closure.',
    ambiguousTime:
      'This time is ambiguous because the clocks change. Choose a different time.',
    pastTime: 'Choose a time that has not passed.',
    unavailableTime: 'This time is not available. Choose a different time.',
  },
  format: {
    duration: {
      minutes: (n: number) => `${n} min`,
      hours: (n: number) => `${n} h`,
      hoursMinutes: (h: number, m: number) => `${h} h ${m} min`,
    },
  },
  appointmentDetails: {
    service: 'Service',
    staff: 'With',
    day: 'Day',
    time: 'Time',
    duration: 'Duration',
    price: 'Price',
    status: 'Status',
    timeRange: (start: string, end: string) => `${start} to ${end}`,
  },
  appointmentStatus: {
    confirmed: 'Confirmed',
    cancelled: 'Cancelled',
    completed: 'Completed',
    'no-show': 'No-show',
  },
};
