export type RegionYear = {
  year: number;
  cases: number;
  casesToWeek: number;
};

export type RegionLatest = {
  cases: number;
  casesToWeek: number;
  share?: number;
  shareCumulative?: number;
  incidence?: number;
  deathsRelated?: number;
  deathsInvestigation?: number;
  deaths?: number;
  fatality?: number;
};

export type RegionClinical = {
  confirmed: number;
  confirmedPct: number;
  probable: number;
  probablePct: number;
  severe: number;
  severePct: number;
  withWarning: number;
  withWarningPct: number;
  withoutWarning: number;
  withoutWarningPct: number;
};

export type Region = {
  ubigeo: string;
  name: string;
  population: number;
  latest: RegionLatest;
  yearly: RegionYear[];
  weekly: [number, number, number][];
  demographics: {
    ageGroups: { label: string; cases: number }[];
    pyramid: { label: string; cases: number }[];
    sex: { name: string; value: number }[];
  };
  clinical?: RegionClinical;
  clinicalHistory: { name: string; value: number }[];
  hasHistory: boolean;
};

export type NationalYear = {
  year: number;
  cases: number;
  casesToWeek: number;
  incidence: number;
  incidenceToWeek: number;
  deaths: number;
  deathsToWeek: number;
  fatality: number;
  fatalityToWeek: number;
  currentWeekCases: number;
  currentWeekDeaths: number;
};

export type National = {
  latest: {
    cases: number;
    casesToWeek: number;
    confirmed: number;
    probable: number;
    deaths: number;
    deathsToWeek: number;
    fatality: number;
    incidence: number;
    currentWeekCases: number;
    currentWeekDeaths: number;
    severe: number;
    withWarning: number;
    withoutWarning: number;
  };
  yearly: NationalYear[];
  weekly: { year: number; week: number; confirmed: number; probable: number; cases: number }[];
  cumulativeWeekly: { year: number; week: number; cases: number }[];
  ageGroups: {
    label: string;
    cases: number;
    pct: number;
    incidence: number;
    deaths: number;
    fatality: number;
  }[];
  agePyramid: { label: string; female: number; male: number }[];
  sex: { name: string; value: number }[];
};

export type DashboardData = {
  meta: {
    generatedAt: string;
    week: number;
    cutoffDate: string;
    year: number;
    source: string;
    sourceUrl: string;
    historySource: string;
    historyUrl: string;
    populationSource: string;
    license: string;
    disclaimer: string;
    totals: {
      cases: number;
      deaths: number;
      population: number;
      incidence: number;
      fatality: number;
    };
    validation: {
      nationalCasesApp: number;
      regionsSum: number;
      nationalDeathsApp: number;
      regionsDeathsSum: number;
    };
  };
  national: National;
  regions: Region[];
  history: {
    weekly: { year: number; week: number; cases: number }[];
    yearlyCsv: Record<string, number>;
  };
};

export type Metric = "cases" | "incidence" | "deaths" | "fatality";
