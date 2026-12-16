const blogs = [
  {
    category: 'Engineering',
    date: 'NOV 18, 2026',
    read: '6 MIN READ',
    author: 'Arjun Nair',
    role: 'Engineering Lead · CSED Tech Pod',
    title: 'Shipping Multi-Agent Workflows in 48 Hours',
    excerpt: 'How our student engineering pod wired tool-calling agents and live telemetry during HackCSED.',
    body: 'During HackCSED, our four-person engineering pod set out to build an autonomous campus research assistant that could triage event feedback, query club documentation, and draft weekly sprint summaries without human babysitting.',
    sections: [
      {
        title: '1. Splitting the Monolith into Deterministic Roles',
        text: 'Our first prototype failed within two hours because a single prompt tried to plan, fetch APIs, and format Markdown simultaneously. Breaking the loop into a router agent, a retrieval worker, and a strict schema validator cut hallucinated tool calls by 78%.',
        quote: 'Every agent boundary should have a typed contract. When the schema rejects bad output early, debugging takes seconds instead of hours.',
      },
      {
        title: '2. Live Telemetry on the Sphere',
        text: 'By streaming state transitions over a lightweight Zustand store, our dashboard reflected every agent handoff in real time—letting judges watch the system reason, recover from rate limits, and ship clean output before the final bell.',
      },
    ],
  },
  {
    category: 'Events', date: 'NOV 04', read: '5 MIN READ', author: 'Mira Shah',
    title: 'HackCSED: A Weekend of Ideas and Impact',
    excerpt: 'Inside student teams turning campus problems into practical prototypes.',
    body: 'HackCSED brought students together to explore problems worth solving. Teams interviewed potential users, built quick prototypes, and shared what they learned with mentors.\n\nThe strongest projects started with a clear need and a small experiment.',
  },
  {
    category: 'Startups', date: 'OCT 28', read: '6 MIN READ', author: 'Devansh Kulkarni',
    title: 'Why Student Founders Should Talk to Users First',
    excerpt: 'A field guide to running short discovery interviews between classes.',
    body: 'It is tempting to build the full product before speaking with the people who might use it. A few short conversations can reveal which assumptions matter.\n\nAsk about recent experiences, listen for workarounds, and test the smallest idea that could help.',
  },
  {
    category: 'Engineering', date: 'OCT 07', read: '5 MIN READ', author: 'Sanya Verma',
    title: 'State Machines with Zustand and GSAP',
    excerpt: 'Keeping complex motion deterministic across React and WebGL layers.',
    body: 'Animation becomes easier to reason about when each transition has a clear starting state and outcome. Shared state can coordinate the interface while focused timelines handle visual details.\n\nKeep state changes explicit and account for reduced-motion preferences.',
  },
  {
    category: 'Community', date: 'SEP 19', read: '5 MIN READ', author: 'Nisha Kapoor',
    title: 'Designing a Visual Identity for CSED',
    excerpt: 'The thinking behind a bold, high-contrast look for a community of builders.',
    body: 'A strong identity helps a community feel recognizable across events, digital spaces, and the work members create. Color, type, and imagery each contribute to that shared language.',
  },
  {
    category: 'Startups', date: 'AUG 06', read: '7 MIN READ', author: 'Aditya Krishnan',
    title: 'Building Products Around Real Needs',
    excerpt: 'How early teams can turn a campus observation into a useful product idea.',
    body: 'Good product ideas often begin with careful observation. Notice recurring friction, ask people how they handle it today, then test whether a simple improvement makes a difference.',
  },
];

export default blogs;
