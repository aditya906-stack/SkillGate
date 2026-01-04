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
        name: 'JavaScript', 
        category: 'Language', 
        icon: 'fa-js', 
        description: 'Core web programming language',
        resources: [
          { title: 'MDN Web Docs - JavaScript', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript', type: 'article' },
          { title: 'JavaScript.info', url: 'https://javascript.info/', type: 'course' }
        ]
      },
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
      { name: 'Python', category: 'Language', icon: 'fa-python', description: 'Versatile programming language' },
      { name: 'MongoDB', category: 'Database', icon: 'fa-database', description: 'NoSQL database program' }
    ];

    // Check if skills exist
    const count = await Skill.countDocuments();
    if (count === 0) {
      await Skill.insertMany(skills);
      return res.json({ msg: 'Skills seeded successfully', skills });
    } else {
      // Update existing skills with resources (For dev/demo purposes)
      for (const skillData of skills) {
        await Skill.findOneAndUpdate({ name: skillData.name }, { resources: skillData.resources });
      }
      return res.json({ msg: 'Skills updated/seeded successfully' });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};
