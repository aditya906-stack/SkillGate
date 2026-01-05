const Skill = require('../models/Skill');

exports.getSkills = async (req, res) => {
  try {
    const skills = await Skill.find().sort({ name: 1 });
    res.json(skills);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

exports.seedSkills = async (req, res) => {
  try {
    const skills = [
      { 
        name: 'React', 
        category: 'Frontend', 
        icon: 'fa-react', 
        description: 'Library for building user interfaces',
        resources: [
          { title: 'React Official Documentation', url: 'https://react.dev/', type: 'article' },
          { title: 'React Tutorial for Beginners', url: 'https://www.youtube.com/watch?v=SqcY0GlETPk', type: 'video' }
        ]
      },
      { 
        name: 'Node.js', 
        category: 'Backend', 
        icon: 'fa-node', 
        description: 'JavaScript runtime built on Chrome\'s V8',
        resources: [
          { title: 'Node.js Docs', url: 'https://nodejs.org/en/docs/', type: 'article' },
          { title: 'Node.js Crash Course', url: 'https://www.youtube.com/watch?v=fBNz5xF-Kx4', type: 'video' }
        ]
      },
      { 
        name: 'Python', 
        category: 'Language', 
        icon: 'fa-python', 
        description: 'Versatile programming language for Web, Data, and AI',
        resources: [
          { title: 'Python.org', url: 'https://www.python.org/', type: 'article' }
        ]
      },
      { 
        name: 'Java', 
        category: 'Language', 
        icon: 'fa-java', 
        description: 'Object-oriented programming language',
        resources: [
            { title: 'Java Documentation', url: 'https://docs.oracle.com/en/java/', type: 'article' }
        ]
      },
      { 
        name: 'TypeScript', 
        category: 'Language', 
        icon: 'fa-code', 
        description: 'Typed superset of JavaScript',
        resources: [
            { title: 'TypeScript Docs', url: 'https://www.typescriptlang.org/docs/', type: 'article' }
        ]
      },
      { 
        name: 'Docker', 
        category: 'DevOps', 
        icon: 'fa-docker', 
        description: 'Platform for developing, shipping, and running applications',
        resources: [
            { title: 'Docker Get Started', url: 'https://www.docker.com/get-started/', type: 'article' }
        ]
      },
      { 
        name: 'AWS', 
        category: 'Cloud', 
        icon: 'fa-aws', 
        description: 'Amazon Web Services cloud platform',
        resources: [
            { title: 'AWS Documentation', url: 'https://docs.aws.amazon.com/', type: 'article' }
        ]
      },
      { 
        name: 'SQL', 
        category: 'Database', 
        icon: 'fa-database', 
        description: 'Standard language for relational databases',
        resources: [
            { title: 'W3Schools SQL', url: 'https://www.w3schools.com/sql/', type: 'course' }
        ]
      },
      { 
        name: 'Ethical Hacking', 
        category: 'Security', 
        icon: 'fa-user-secret', 
        description: 'Security testing and vulnerability assessment',
        resources: [
            { title: 'HackerOne', url: 'https://www.hackerone.com/', type: 'article' }
        ]
      },
      { 
        name: 'Machine Learning', 
        category: 'AI/ML', 
        icon: 'fa-brain', 
        description: 'Building systems that learn from data',
        resources: [
            { title: 'Google ML Crash Course', url: 'https://developers.google.com/machine-learning/crash-course', type: 'course' }
        ]
      }
    ];

    // Upsert all skills
    for (const skillData of skills) {
      await Skill.findOneAndUpdate(
        { name: skillData.name }, 
        skillData, 
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    return res.json({ msg: 'Skills seeded/updated successfully', count: skills.length });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};
