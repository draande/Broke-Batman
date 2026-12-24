export type SkillCategory =
  | "Language"
  | "Framework"
  | "Cloud"
  | "Database"
  | "Data & AI"
  | "DevOps & Testing"
  | "Tool";

type SkillEntry = {
  canonical: string;
  category: SkillCategory;
  aliases?: string[];
};

/**
 * Single source of truth for canonical skill names, aliases, and categories.
 * Shared by job-posting extraction, match scoring, and skills analytics.
 */
export const SKILL_TAXONOMY: SkillEntry[] = [
  // Languages
  {
    canonical: "TypeScript",
    category: "Language",
    aliases: ["ts", "typescript"],
  },
  {
    canonical: "JavaScript",
    category: "Language",
    aliases: ["js", "javascript", "es6", "ecmascript"],
  },
  { canonical: "Python", category: "Language", aliases: ["python", "python3"] },
  { canonical: "Java", category: "Language", aliases: ["java"] },
  { canonical: "Go", category: "Language", aliases: ["go", "golang"] },
  { canonical: "Rust", category: "Language", aliases: ["rust", "rustlang"] },
  { canonical: "C++", category: "Language", aliases: ["c++", "cpp"] },
  { canonical: "C#", category: "Language", aliases: ["c#", "csharp"] },
  { canonical: "C", category: "Language", aliases: [] },
  { canonical: "Ruby", category: "Language", aliases: ["ruby"] },
  { canonical: "PHP", category: "Language", aliases: ["php"] },
  { canonical: "Swift", category: "Language", aliases: ["swift"] },
  { canonical: "Kotlin", category: "Language", aliases: ["kotlin"] },
  { canonical: "Scala", category: "Language", aliases: ["scala"] },
  { canonical: "SQL", category: "Language", aliases: ["sql"] },
  { canonical: "HTML", category: "Language", aliases: ["html", "html5"] },
  { canonical: "CSS", category: "Language", aliases: ["css", "css3"] },
  {
    canonical: "Bash",
    category: "Language",
    aliases: ["bash", "shell scripting"],
  },

  // Frameworks & Runtimes
  {
    canonical: "React",
    category: "Framework",
    aliases: ["react", "react.js", "reactjs"],
  },
  {
    canonical: "Next.js",
    category: "Framework",
    aliases: ["next.js", "nextjs"],
  },
  {
    canonical: "Node.js",
    category: "Framework",
    aliases: ["node.js", "nodejs"],
  },
  {
    canonical: "Vue",
    category: "Framework",
    aliases: ["vue", "vue.js", "vuejs"],
  },
  { canonical: "Angular", category: "Framework", aliases: ["angular"] },
  { canonical: "Svelte", category: "Framework", aliases: ["svelte"] },
  {
    canonical: "Tailwind CSS",
    category: "Framework",
    aliases: ["tailwind", "tailwind css", "tailwindcss"],
  },
  {
    canonical: "Express",
    category: "Framework",
    aliases: ["express.js", "expressjs"],
  },
  { canonical: "Django", category: "Framework", aliases: ["django"] },
  { canonical: "FastAPI", category: "Framework", aliases: ["fastapi"] },
  { canonical: "Flask", category: "Framework", aliases: ["flask"] },
  {
    canonical: "Spring Boot",
    category: "Framework",
    aliases: ["spring boot", "springboot"],
  },
  {
    canonical: "Ruby on Rails",
    category: "Framework",
    aliases: ["ruby on rails", "rails"],
  },
  { canonical: ".NET", category: "Framework", aliases: [".net", "dotnet"] },
  {
    canonical: "React Native",
    category: "Framework",
    aliases: ["react native"],
  },
  { canonical: "Flutter", category: "Framework", aliases: ["flutter"] },
  { canonical: "GraphQL", category: "Framework", aliases: ["graphql"] },
  {
    canonical: "REST",
    category: "Framework",
    aliases: ["rest", "rest api", "restful"],
  },
  { canonical: "gRPC", category: "Framework", aliases: ["grpc"] },
  { canonical: "Prisma", category: "Framework", aliases: ["prisma"] },

  // Cloud
  {
    canonical: "Amazon Web Services",
    category: "Cloud",
    aliases: ["aws", "amazon web services"],
  },
  {
    canonical: "Google Cloud",
    category: "Cloud",
    aliases: ["gcp", "google cloud", "google cloud platform"],
  },
  {
    canonical: "Azure",
    category: "Cloud",
    aliases: ["azure", "microsoft azure"],
  },
  { canonical: "Cloudflare", category: "Cloud", aliases: ["cloudflare"] },
  { canonical: "Vercel", category: "Cloud", aliases: ["vercel"] },
  { canonical: "Serverless", category: "Cloud", aliases: ["serverless"] },

  // Databases & Messaging
  {
    canonical: "PostgreSQL",
    category: "Database",
    aliases: ["postgres", "postgresql", "psql"],
  },
  {
    canonical: "MySQL",
    category: "Database",
    aliases: ["mysql", "mariadb"],
  },
  {
    canonical: "MongoDB",
    category: "Database",
    aliases: ["mongodb", "mongo"],
  },
  { canonical: "Redis", category: "Database", aliases: ["redis"] },
  {
    canonical: "DynamoDB",
    category: "Database",
    aliases: ["dynamodb", "dynamo"],
  },
  {
    canonical: "Elasticsearch",
    category: "Database",
    aliases: ["elasticsearch", "opensearch"],
  },
  {
    canonical: "Kafka",
    category: "Database",
    aliases: ["kafka", "apache kafka"],
  },
  { canonical: "RabbitMQ", category: "Database", aliases: ["rabbitmq"] },
  { canonical: "SQLite", category: "Database", aliases: ["sqlite"] },
  { canonical: "Supabase", category: "Database", aliases: ["supabase"] },

  // Data & AI
  {
    canonical: "Machine Learning",
    category: "Data & AI",
    aliases: ["machine learning"],
  },
  {
    canonical: "Deep Learning",
    category: "Data & AI",
    aliases: ["deep learning"],
  },
  { canonical: "PyTorch", category: "Data & AI", aliases: ["pytorch"] },
  { canonical: "TensorFlow", category: "Data & AI", aliases: ["tensorflow"] },
  {
    canonical: "Scikit-learn",
    category: "Data & AI",
    aliases: ["scikit-learn", "sklearn"],
  },
  { canonical: "Pandas", category: "Data & AI", aliases: ["pandas"] },
  { canonical: "NumPy", category: "Data & AI", aliases: ["numpy"] },
  { canonical: "Snowflake", category: "Data & AI", aliases: ["snowflake"] },
  { canonical: "Databricks", category: "Data & AI", aliases: ["databricks"] },
  { canonical: "Airflow", category: "Data & AI", aliases: ["airflow"] },
  { canonical: "dbt", category: "Data & AI", aliases: ["dbt"] },
  {
    canonical: "Spark",
    category: "Data & AI",
    aliases: ["apache spark", "pyspark"],
  },
  { canonical: "LLM", category: "Data & AI", aliases: ["llm", "llms"] },
  { canonical: "RAG", category: "Data & AI", aliases: ["rag"] },
  { canonical: "LangChain", category: "Data & AI", aliases: ["langchain"] },

  // DevOps & Testing
  { canonical: "Docker", category: "DevOps & Testing", aliases: ["docker"] },
  {
    canonical: "Kubernetes",
    category: "DevOps & Testing",
    aliases: ["kubernetes", "k8s"],
  },
  {
    canonical: "Terraform",
    category: "DevOps & Testing",
    aliases: ["terraform"],
  },
  {
    canonical: "CI/CD",
    category: "DevOps & Testing",
    aliases: ["ci/cd", "cicd"],
  },
  {
    canonical: "GitHub Actions",
    category: "DevOps & Testing",
    aliases: ["github actions"],
  },
  {
    canonical: "Playwright",
    category: "DevOps & Testing",
    aliases: ["playwright"],
  },
  { canonical: "Cypress", category: "DevOps & Testing", aliases: ["cypress"] },
  { canonical: "Vitest", category: "DevOps & Testing", aliases: ["vitest"] },
  { canonical: "Jest", category: "DevOps & Testing", aliases: ["jest"] },
  {
    canonical: "Observability",
    category: "DevOps & Testing",
    aliases: ["datadog", "prometheus", "grafana", "opentelemetry"],
  },

  // Tools & Architecture
  { canonical: "Git", category: "Tool", aliases: ["git"] },
  { canonical: "Linux", category: "Tool", aliases: ["linux"] },
  { canonical: "Figma", category: "Tool", aliases: ["figma"] },
  {
    canonical: "System Design",
    category: "Tool",
    aliases: ["system design", "distributed systems"],
  },
  {
    canonical: "Microservices",
    category: "Tool",
    aliases: ["microservices", "microservice"],
  },
  {
    canonical: "Stripe",
    category: "Tool",
    aliases: ["stripe"],
  },
  {
    canonical: "OAuth",
    category: "Tool",
    aliases: ["oauth", "oauth2", "oidc"],
  },
  {
    canonical: "Accessibility",
    category: "Tool",
    aliases: ["wcag", "a11y", "accessibility"],
  },
];

const aliasMap = new Map<string, string>();
const categoryMap = new Map<string, SkillCategory>();
export const EXTRACTION_SKILL_TERMS: string[] = [];

for (const entry of SKILL_TAXONOMY) {
  aliasMap.set(entry.canonical.toLowerCase(), entry.canonical);
  categoryMap.set(entry.canonical, entry.category);
  const terms = new Set<string>(entry.aliases?.length ? entry.aliases : []);
  if (entry.canonical.length > 1) terms.add(entry.canonical);
  for (const term of terms) {
    aliasMap.set(term.toLowerCase(), entry.canonical);
    EXTRACTION_SKILL_TERMS.push(term);
  }
}

export function canonicalSkill(s: string): string {
  const trimmed = s.trim();
  return aliasMap.get(trimmed.toLowerCase()) || trimmed.slice(0, 80);
}

export function skillCategory(s: string): SkillCategory {
  return categoryMap.get(canonicalSkill(s)) || "Tool";
}

export function requirements(text: string) {
  return {
    years: Number(
      text.match(/(\d+)(?:\s*(?:-|–|to)\s*\d+)?\+?\s*(?:years|yrs)/i)?.[1] || 0,
    ),
    education: /ph\.?d|doctorate/i.test(text)
      ? "Doctorate"
      : /master/i.test(text)
        ? "Master"
        : /bachelor|b\.?s\.? degree/i.test(text)
          ? "Bachelor"
          : "",
  };
}

export function matchScore(
  skills: { skill: { name: string }; preferred: boolean }[],
  profile: { name: string; proficiency: string }[],
  text: string,
  years: number,
  education: string,
) {
  const required = [
    ...new Set(
      skills
        .filter((s) => !s.preferred)
        .map((s) => canonicalSkill(s.skill.name)),
    ),
  ];
  const preferred = [
    ...new Set(
      skills
        .filter((s) => s.preferred)
        .map((s) => canonicalSkill(s.skill.name)),
    ),
  ];
  const weight: Record<string, number> = {
    Learning: 0.25,
    Familiar: 0.5,
    Proficient: 0.8,
    Strong: 1,
  };
  const lookup = new Map(
    profile.map((s) => [canonicalSkill(s.name), weight[s.proficiency] || 0]),
  );
  const req = requirements(text);
  const levels = ["", "Bachelor", "Master", "Doctorate"];
  const skill = required.length
    ? Math.round(
        (required.reduce((v, s) => v + (lookup.get(s) || 0), 0) /
          required.length) *
          100,
      )
    : null;
  const experience = req.years
    ? Math.round(Math.min(1, years / req.years) * 100)
    : null;
  const edu = req.education
    ? levels.indexOf(education) >= levels.indexOf(req.education)
      ? 100
      : 0
    : null;
  const parts = [
    { name: "Skills", score: skill, weight: 0.7 },
    { name: "Experience", score: experience, weight: 0.2 },
    { name: "Education", score: edu, weight: 0.1 },
  ];
  const available = parts.filter((p) => p.score !== null);
  const totalWeight = available.reduce((n, p) => n + p.weight, 0);
  return {
    score: totalWeight
      ? Math.round(
          available.reduce((n, p) => n + p.score! * p.weight, 0) / totalWeight,
        )
      : null,
    parts,
    matched: required.filter((s) => lookup.has(s)),
    missing: required.filter((s) => !lookup.has(s)),
    preferredMatched: preferred.filter((s) => lookup.has(s)),
    preferredMissing: preferred.filter((s) => !lookup.has(s)),
    preferred,
    requirements: req,
  };
}
