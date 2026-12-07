// Everything personal on the site lives here. Projects come from GitHub
// (see scripts/fetch-github.mjs); this file decides which ones get a house,
// and can override any repo's description.

export default {
  name: 'Quentin Alpesse',
  role: 'Software developer',
  school: '19 Brussels · 42 Network',
  location: 'Brussels, Belgium',
  tagline: 'I build things from the ground up, one block at a time.',

  // TODO: make this sound like you.
  about: [
    'I learned to program at 19 Brussels, part of the 42 Network: no teachers, no lectures, just projects and peer review. Most of my early work is in C, rebuilding the foundations myself — a libc, a shell, a ray tracer, a dining philosophers simulation.',
    'From there I moved up the stack: an HTTP server in C++, containerised infrastructure with Docker, and a full-stack TypeScript web app. Lately I have been exploring data science and machine learning in Python, and building small tools I actually use every day.',
  ],

  github: 'QuintusAlp',
  email: 'quentin.alpesse@gmail.com',
  linkedin: 'https://www.linkedin.com/in/quentin-alpesse/',
  cv: '',         // TODO: link to a PDF, e.g. '/cv.pdf' placed in public/

  // Every visit grows a new random island (with every landmark on it).
  // Set a number here to always show the same one; `?seed=1234` in the URL also picks one.
  seed: null,

  // Each repo pinned on the GitHub profile gets a house, in pin order.
  // This list is only used if the snapshot has no pinned repos (max 8).
  featured: ['transcendance', 'Webserv', 'MiniRt', 'minishell', 'token-pet', '42-dslr', 'inception', 'philosopher'],
  // Repos never shown anywhere.
  hidden: ['QuintusAlp', 'sarah-birthday', 'tiktok-legal'],

  // Override or fill in GitHub descriptions (several repos have none or a terse one).
  // TODO: check these, they are my best reading of each 42 subject.
  blurbs: {
    transcendance: 'The final project of the 42 common core: a full-stack, real-time multiplayer web app built with a team.',
    Webserv: 'An HTTP/1.1 server written from scratch in C++, handling many clients at once with non-blocking I/O and poll().',
    MiniRt: 'A ray tracer in C: spheres, planes and cylinders with lighting and shadows, rendered pixel by pixel.',
    minishell: 'A small bash-like shell in C with pipes, redirections, environment variables and signal handling.',
    'token-pet': 'A pixel-art pet that lives above the Claude Code prompt, feeds on your tokens and evolves.',
    '42-dslr': 'Data science and logistic regression from scratch in Python: a sorting hat that predicts a student\'s house.',
    inception: 'A small infrastructure of Docker containers (NGINX, WordPress, MariaDB) orchestrated with Docker Compose.',
    philosopher: 'The dining philosophers problem in C, solved with threads and mutexes without deadlocks or data races.',
    ft_linear_regression: 'A linear regression trained with gradient descent, written from scratch in Python.',
    fil_de_fer: 'A wireframe renderer in C that reads height maps and draws them in isometric projection.',
    pipex: 'Recreating shell pipes in C with fork, pipe and dup2.',
    push_swap: 'Sorting numbers with two stacks and the fewest possible operations.',
    libft: 'My own C standard library, the first project at 19, reused in every C project after it.',
    get_next_line: 'Reading a file one line at a time in C, with a static buffer.',
    ft_printf: 'A reimplementation of printf in C with variadic arguments.',
    my_nvim_config: 'My Neovim configuration, in Lua.',
  },

  // TODO: adjust dates and wording.
  journey: [
    { when: '2024', title: 'Started at 19 Brussels', text: 'Joined the 42 Network school in Brussels. First projects: libft, ft_printf, get_next_line.' },
    { when: '2024 – 2025', title: 'The C common core', text: 'Algorithms, Unix processes, threads and graphics: push_swap, pipex, philosophers, FdF, minishell, MiniRT.' },
    { when: '2025', title: 'Systems and the web', text: 'An HTTP server in C++, Docker infrastructure, and transcendance, the team project that closes the common core.' },
    { when: '2026', title: 'Data and tools', text: 'Post common core: machine learning from scratch in Python, and developer tools like token-pet.' },
  ],

  // Shown next to the languages that come from GitHub.
  tools: ['Git', 'Linux', 'Docker', 'Neovim', 'Make', 'Three.js', 'Vite'],
};
