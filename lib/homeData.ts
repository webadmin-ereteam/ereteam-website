import { Database, TrendingUp, BarChart3 } from "lucide-react";

export const services = [
  {
    icon: Database,
    title: "Data, Cloud & AI",
    href: "/services/data-cloud-ai",
    description:
      "Modern data architecture, cloud migration, AI/ML solutions, and data governance. We help you build the data foundation your business needs to compete.",
    tags: ["IBM", "AWS", "Databricks", "Snowflake"],
    gradient: "from-[#0D3A5C] to-[#0a2540]",
    accent: "#38bdf8",
    textLight: true,
    image: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&q=80&w=1000",
  },
  {
    icon: TrendingUp,
    title: "Financial Performance & Intelligence",
    href: "/services/financial-performance-intelligence",
    description:
      "Integrated FP&A, budgeting, forecasting, and financial consolidation. Transform your finance function with data-driven insights.",
    tags: ["IBM Planning Analytics", "TM1", "Cognos"],
    gradient: "from-[#1A1A2E] to-[#2e1065]",
    accent: "#a78bfa",
    textLight: true,
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=1000",
  },
  {
    icon: BarChart3,
    title: "Marketing Intelligence",
    href: "/services/marketing-intelligence",
    description:
      "Marketing analytics, campaign intelligence, attribution modelling, and ROI optimization. Turn your marketing spend into competitive advantage.",
    tags: ["Tableau", "Alteryx", "DataRobot"],
    gradient: "from-[#1a0a14] to-[#3d0028]",
    accent: "#f472b6",
    textLight: true,
    image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&q=80&w=1000",
  },
];

export const products = [
  {
    name: "Obserian",
    href: "https://obserian.com",
    internalHref: "/products/obserian",
    tagline: "Validate. Monitor. Trust.",
    description:
      "Monitor data quality, compare records across systems and see which reports a change could affect.",
    logo: "/logos/products/obserian.svg",
    color: "#7454A2",
    image: "/images/ai/product_obserian.png",
  },
  {
    name: "Pharmeta",
    href: "https://pharmeta.io",
    internalHref: "/products/pharmeta",
    tagline: "Product and customer data",
    description:
      "Match and standardize product and customer records across systems to create a shared view of each product or customer.",
    logo: "/logos/products/pharmeta_logo.png",
    color: "#305d9a",
    image: "/images/ai/product_pharmeta.png",
  },
  {
    name: "Maturytics",
    href: "https://maturytics.com",
    internalHref: "/products/maturytics",
    tagline: "Data and analytics maturity",
    description:
      "Assess how your organization uses data and analytics and decide where to focus your next improvements.",
    logo: "/logos/products/maturytics.svg",
    color: "var(--orange-ink)",
    image: "/images/ai/product_maturytics.png",
  },
];

export const selectedWork = [
  { slug: "commercial-analytics-market-intelligence-platform", image: "/images/ai/work_pharma.png" },
  { slug: "enterprise-risk-performance-analytics-platform", image: "/images/ai/work_finance1.png" },
  { slug: "enterprise-financial-planning-consolidation", image: "/images/ai/work_finance2.png" },
];

export const partners = [
  { name: "IBM", logo: "/logos/partners/ibm.png" },
  { name: "AWS", logo: "/logos/partners/aws.png" },
  { name: "Databricks", logo: "/logos/partners/databricks.png" },
  { name: "Alteryx", logo: "/logos/partners/alteryx.png" },
  { name: "Tableau", logo: "/logos/partners/tableau.png" },
  { name: "DataRobot", logo: "/logos/partners/Datarobot_logo.png" },
  { name: "Snowflake", logo: "/logos/partners/snowflake.png" },
  { name: "Apparo", logo: "/logos/partners/apparo.png" },
  { name: "Theobald Software", logo: "/logos/partners/theobald.png" },
];
