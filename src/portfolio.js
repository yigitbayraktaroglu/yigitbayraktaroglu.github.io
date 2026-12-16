export const email = 'yigitbayraktaroglu02@gmail.com'

export const sections = [
  { id: 'summary', label: 'Summary' },
  { id: 'experience', label: 'Experience & Education' },
  { id: 'skills', label: 'Skills' },
  { id: 'languages-certificates', label: 'Languages & Certificates' },
  { id: 'projects', label: 'Projects' },
]

export const profile = [
  { label: 'Location', value: 'Vienna, Austria' },
  { label: 'Focus', value: 'Full-stack development, backend systems, digital banking' },
  { label: 'Current stack', value: '.NET, React, Next.js, SQL, MongoDB' },
]

export const summary = 'Software Developer and MSc student in Software Engineering at TU Wien, with experience in full-stack development, backend systems, and digital banking solutions. Most recently worked at AlBarakaTech Global, developing the Albaraka Turk Bank Internet Branch using ASP.NET Web Forms. Previous experience includes e-commerce and CRM development with .NET, React, Next.js, SQL, and MongoDB. Holds a BSc in Computer Engineering from Marmara University.'

export const career = [
  {
    id: 'albarakatech',
    kind: 'Experience',
    label: 'AlBarakaTech',
    code: 'ABT',
    organization: 'AlBarakaTech Global',
    title: 'Software Developer',
    start: '2024-11',
    end: '2026-08',
    details: [
      'Developed the Albaraka Turk Bank Internet Branch as a full-stack developer using ASP.NET Web Forms.',
      'Contributed to Channel Banking Solutions Department projects focused on digital banking and customer-facing financial services.',
      'Worked with Agile practices, Azure DevOps, and SonarQube to support maintainable software delivery.',
    ],
  },
  {
    id: 'mobitek',
    kind: 'Experience',
    label: 'Mobitek',
    code: 'MBK',
    organization: 'Mobitek Marketing Group',
    title: 'Software Developer / Software Development Associate / Software Development Intern',
    start: '2023-07',
    end: '2024-10',
    details: [
      'Developed backend systems for e-commerce platforms using NopCommerce architecture and .NET server-side logic.',
      'Built and maintained CRM and front-end features using React, Next.js, MongoDB, and SQL.',
      'Progressed from intern to associate and software developer roles across one year and six months.',
    ],
  },
  {
    id: 'engineers-club',
    kind: 'Experience',
    label: 'Engineers Club',
    code: 'MEC',
    organization: 'Marmara University Young Engineers Club',
    title: 'Member of the Board of Directors',
    start: '2022-05',
    end: '2023-05',
    details: ['Organized career days and coordinated social events to support student engagement and professional networking.'],
  },
  {
    id: 'tu-wien',
    kind: 'Education',
    label: 'TU Wien',
    code: 'TUW',
    organization: 'Technische Universität Wien',
    title: 'Master of Science in Software Engineering',
    start: '2026-10',
    end: '2028-07',
    expected: true,
  },
  {
    id: 'marmara',
    kind: 'Education',
    label: 'Marmara University',
    code: 'MU',
    organization: 'Marmara University',
    title: 'Bachelor of Science in Computer Engineering',
    start: '2020',
    end: '2024',
    note: 'GPA: 2.9/4.0',
  },
  {
    id: 'high-school',
    kind: 'Education',
    label: 'High School',
    code: 'HS',
    organization: 'Evrensel Matematik Koyu Private Science High School',
    title: 'High School Diploma',
    start: '2016',
    end: '2020',
    note: 'Graduated as Valedictorian',
  },
]

export const skills = [
  { title: 'Programming & Backend', items: ['.NET', 'ASP.NET Web Forms', 'Java', 'Python', 'SQL', 'MongoDB'] },
  { title: 'Frontend & Mobile', items: ['JavaScript', 'React', 'Next.js', 'HTML', 'CSS', 'Swift'] },
  { title: 'Tools & Practices', items: ['Git', 'Docker', 'Azure DevOps', 'SonarQube', 'Agile', 'Scrum'] },
]

export const languages = [
  { label: 'English', value: 'C1 · IELTS Academic 7.0 · April 2025' },
  { label: 'Turkish', value: 'Native' },
]

export const training = [
  { label: 'The Banks Association of Turkey', value: 'Agile Scrum Training, March 2025' },
  { label: 'Patika.dev', value: 'NewMind AI Fullstack Bootcamp, October 2024 – December 2024' },
  { label: 'Global AI', value: 'Akbank Python Bootcamp, February 2024' },
  { label: 'Patika.dev', value: 'Akbank .NET Bootcamp, December 2023 – January 2024' },
  { label: 'Unilever ITopia', value: 'First place in the case analysis competition' },
  { label: 'BTK Academy', value: 'Git, GitHub, Docker certified courses' },
]

export const projects = [
  {
    title: 'Bachelor Thesis: Football Match Analysis',
    description: 'Deep learning-based football video analysis system using YOLOv5, K-Means clustering, ball interpolation, and camera motion estimation.',
    url: 'https://github.com/yigitbayraktaroglu/FootballAnalysis',
  },
  {
    title: 'Traffic Index Prediction using Machine Learning',
    description: 'Built a traffic congestion prediction model for Istanbul using weather and traffic data, with Gradient Boosting reaching the best MAE of about 3.50.',
  },
  {
    title: 'Traffic Sign Detection using Classical Image Processing',
    description: 'Created a detection pipeline with denoising, resizing, contrast adjustment, Canny edge detection, Hough Transform, and Douglas-Peucker contour approximation.',
  },
  {
    title: 'Text Classification using Random Forest, Word2Vec, and RNN',
    description: 'Compared Random Forest, Word2Vec-SkipGram with Random Forest, and RNN approaches; evaluated performance with precision and macro-averaged F1 score.',
  },
]

// Places along the career route, in order, for the journey globe. Each stop shows the
// career entry with the same id; altitude is the camera's height above the globe (radius 1).
export const journey = {
  overview: { lat: 42, lon: 24, altitude: 2.3 },
  stops: [
    { id: 'high-school', label: 'İzmit', place: 'İzmit, Kocaeli', lat: 40.7654, lon: 29.9408, altitude: 0.06 },
    { id: 'marmara', alsoIds: ['engineers-club'], label: 'Maltepe', place: 'Maltepe, Istanbul', lat: 40.9497, lon: 29.152, altitude: 0.045 },
    { id: 'mobitek', label: 'Kadıköy', place: 'Kadıköy, Istanbul', lat: 40.9906, lon: 29.029, altitude: 0.045 },
    { id: 'albarakatech', label: 'Pendik', place: 'Pendik, Istanbul', lat: 40.877, lon: 29.234, altitude: 0.045 },
    {
      id: 'tu-wien',
      label: 'Vienna',
      place: 'Karlsplatz, Vienna',
      lat: 48.199,
      lon: 16.37,
      // Frame Vienna with the route from Istanbul still in view.
      view: { lat: 45.6, lon: 21, altitude: 1.25 },
    },
  ],
}
