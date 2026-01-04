const Question = require('../models/Question');
const User = require('../models/User');
const Skill = require('../models/Skill');

// @desc    Get assessment questions for a skill and layer
// @route   GET /api/assessment/:skillId
exports.getAssessment = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const skillId = req.params.skillId;
    
    // Find the user's current progress for this skill
    const userSkill = user.skills.find(s => s.skill.toString() === skillId);
    
    if (!userSkill) {
      return res.status(404).json({ msg: 'Skill not found in user profile' });
    }

    if (userSkill.blocked) {
      return res.status(403).json({ msg: 'Assessment blocked due to violation' });
    }

    const currentLayer = userSkill.currentLayer || 1;

    // Fetch random questions for this skill and layer
    // For prototype, we'll just fetch all available questions for this layer (limit to 5)
    const questions = await Question.find({ 
      skill: skillId, 
      layer: currentLayer 
    }).limit(5);

    if (questions.length === 0) {
      return res.status(404).json({ msg: 'No assessment available for this level yet' });
    }

    // Return questions without correct answers (handled by select: false in model, but double check)
    // We didn't use .select('-correctAnswer') explicitly because model has it, but let's be safe if we change model
    const safeQuestions = questions.map(q => ({
      _id: q._id,
      text: q.text,
      options: q.options,
      type: q.type,
      layer: q.layer
    }));

    res.json({
      skillId,
      layer: currentLayer,
      questions: safeQuestions
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Submit assessment
// @route   POST /api/assessment/:skillId/submit
exports.submitAssessment = async (req, res) => {
  try {
    const { answers, behaviourSummary, instantBan, violationReason } = req.body;
    const skillId = req.params.skillId;
    const user = await User.findById(req.user.id);
    
    const userSkillIndex = user.skills.findIndex(s => s.skill.toString() === skillId);
    if (userSkillIndex === -1) {
      return res.status(404).json({ msg: 'Skill not found in user profile' });
    }

    const currentLayer = user.skills[userSkillIndex].currentLayer || 1;

    if (instantBan) {
      // FORCE BAN via direct update to bypass any schema validation issues
      await User.findByIdAndUpdate(req.user.id, {
        $set: { 
          isBanned: true, 
          banReason: violationReason || 'Integrity violation during assessment (Layer-1)' 
        }
      });

      // Attempt to update skill history (nice to have, but ban is priority)
      try {
        user.skills[userSkillIndex].blocked = true;
        user.skills[userSkillIndex].layerScores.push({
          layer: currentLayer,
          score: 0,
          passed: false,
          suspicious: true,
          riskScore: 100,
          violationReason: violationReason || 'Rule-based violation'
        });
        await user.save();
      } catch (e) {
        console.error('Failed to save skill history during ban:', e);
      }

      return res.status(403).json({ 
        msg: 'Security Violation: Account Permanently Banned.',
        banned: true 
      });
    }

    // Fetch questions to check answers (include correctAnswer)
    const questionIds = Object.keys(answers);
    const questions = await Question.find({ _id: { $in: questionIds } }).select('+correctAnswer');

    let score = 0;
    let totalQuestions = 0;

    questions.forEach(q => {
      const userAnswer = answers[q._id];
      if (q.type === 'mcq') {
        totalQuestions += 1;
        if (userAnswer === q.correctAnswer) {
          score += 1;
        }
      } else if (q.type === 'coding') {
        totalQuestions += 1;
        const expected = typeof q.correctAnswer === 'string' ? q.correctAnswer : '';
        const ua = typeof userAnswer === 'string' ? userAnswer : '';
        // Normalize: trim, lowercase, and standardize quotes to single quotes
        const normalize = (s) => String(s).trim().toLowerCase().replace(/"/g, "'");
        if (normalize(ua) === normalize(expected)) {
          score += 1;
        }
      } else if (q.type === 'project') {
        // Project evaluations are manual; do not auto-score
        // Keep question out of automated scoring
      }
    });

    const percentage = totalQuestions > 0 ? (score / totalQuestions) * 100 : 0;
    const passed = percentage >= 70; // 70% passing score
    let riskScore = null;
    let riskExplanation = '';
    const summarize = behaviourSummary || {};
    try {
      const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.AI_API_KEY || process.env.AIzaSyBUbwHjQRbHx16kcXsNn0bBu6V5zH_OKms;
      console.log('AI Analysis Triggered. Key available:', !!apiKey);
      
      if (apiKey) {
        const prompt = `You are an AI behaviour analysis system for an online assessment.

You do NOT ban users.
You ONLY analyze behaviour.

Analyze the behaviour summary and return:
1) riskScore (0–100)
2) short reasoning (1–2 lines)

Rules:
- Honest users usually score around 20–25
- Score ≥ 30 indicates suspicious behaviour
- Be conservative
- Do NOT explain scoring logic

Behaviour data:
${JSON.stringify(summarize)}

Return STRICT JSON only:

{
  "riskScore": number,
  "reason": "short explanation"
}`;
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2 }
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          try {
            // Remove markdown code blocks if present
            const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(cleanText);
            if (typeof parsed?.riskScore === 'number') {
              riskScore = parsed.riskScore;
              riskExplanation = parsed.reason || '';
            }
          } catch {}
        }
      }
    } catch {}

    if (riskScore == null) {
      const avg = Number(summarize.avgTimePerQuestion || 0);
      const variance = Number(summarize.timeVariance || 0);
      const idle = Number(summarize.mouseIdlePercent || 0);
      const changes = Number(summarize.optionChanges || 0);
      const prev = Number(summarize.previousRiskScore || 0);
      let heuristic = 10;
      heuristic += avg < 5 ? 10 : 0;
      heuristic += variance < 1 ? 6 : 0;
      heuristic += idle > 50 ? 8 : 0;
      heuristic += changes > 10 ? 6 : 0;
      heuristic += prev / 4;
      riskScore = Math.min(100, Math.round(heuristic));
      riskExplanation = 'Heuristic risk due to timing/idle/changes/history';
    }

    const suspiciousEntries = user.skills[userSkillIndex].layerScores.filter(ls => ls.suspicious).length;
    let actionMsg = '';
    let forceReattempt = false;
    let bannedSkill = false;

    if (riskScore >= 30) {
      if (suspiciousEntries === 0) {
        forceReattempt = true;
        actionMsg = 'Suspicious activity detected. Please reattempt carefully.';
      } else if (suspiciousEntries === 1) {
        user.skills[userSkillIndex].currentLayer = 1;
        user.skills[userSkillIndex].layerScores = [];
        actionMsg = 'Warning: Progress reset due to repeated suspicious activity.';
      } else {
        user.skills[userSkillIndex].blocked = true;
        bannedSkill = true;
        actionMsg = 'Immediate ban: Repeated suspicious behaviour.';
      }
    }

    let feedback = 'Attempt looks fair and consistent.';
    let fairnessScore = 100;

    if (riskScore !== null) {
      fairnessScore = Math.max(0, 100 - riskScore);
    }

    if (riskScore >= 30) {
      feedback = 'Suspicious behaviour detected. Please reattempt carefully.';
    }

    if (passed) {
      if (!forceReattempt && !bannedSkill) {
        if (currentLayer < 3) {
          user.skills[userSkillIndex].currentLayer += 1;
          user.skills[userSkillIndex].status = 'verifying';
        } else {
          user.skills[userSkillIndex].status = 'verified';
        }
      }
    }

    user.skills[userSkillIndex].layerScores.push({
      layer: currentLayer,
      score: percentage,
      passed: passed && !forceReattempt && !bannedSkill,
      suspicious: riskScore >= 30,
      riskScore,
      violationReason: bannedSkill ? 'Repeated suspicious behaviour' : ''
    });

    await user.save();

    let resources = [];
    if (!passed || forceReattempt) {
      const skill = await Skill.findById(skillId);
      resources = skill?.resources || [];
    }

    res.json({
      score: percentage,
      passed: passed && !forceReattempt && !bannedSkill,
      nextLayer: (passed && !forceReattempt && !bannedSkill && currentLayer < 3) ? currentLayer + 1 : null,
      msg: bannedSkill ? actionMsg : (forceReattempt ? actionMsg : (passed ? 'Assessment Passed!' : 'Assessment Failed. Try again.')),
      feedback,
      fairnessScore,
      resources,
      forceReattempt
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Seed Questions (Dev Helper)
// @route   POST /api/assessment/seed
exports.seedQuestions = async (req, res) => {
  try {
    const skills = await Skill.find();
    const jsSkill = skills.find(s => s.name === 'JavaScript');
    const reactSkill = skills.find(s => s.name === 'React');
    const nodeSkill = skills.find(s => s.name === 'Node.js');

    if (!jsSkill && !reactSkill && !nodeSkill) return res.status(400).json({ msg: 'Skills not found, seed skills first' });

    const questions = [];

    if (jsSkill) {
      questions.push(
        {
          skill: jsSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'What is the output of the following code?\n\nlet x = 10;\nfunction test() {\n  console.log(x);\n  let x = 20;\n}\ntest();',
          options: ['10', '20', 'undefined', 'ReferenceError'],
          correctAnswer: 3,
          explanation: 'Temporal Dead Zone (TDZ) — let is hoisted but uninitialized.'
        },
        {
          skill: jsSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'What is the output?\n\nfunction build() {\n  let result = [];\n  for (var i = 0; i < 3; i++) {\n    result.push(() => i);\n  }\n  return result;\n}\nconst fns = build();\nconsole.log(fns[0](), fns[1](), fns[2]());',
          options: ['0 1 2', '3 3 3', 'undefined undefined undefined', 'Error'],
          correctAnswer: 1,
          explanation: 'var is function scoped; all closures share same i, which is 3 after the loop.'
        },
        {
          skill: jsSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'What is the output of:\nconsole.log([] + {});\nconsole.log({} + []);',
          options: ['"[object Object]" and "[object Object]"', '"" and ""', '"[object Object]" and 0', '"" and "[object Object]"'],
          correctAnswer: 3,
          explanation: 'Parsing difference + ToPrimitive coercion. [] + {} is "" + "[object Object]".'
        },
        {
          skill: jsSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'What is the execution order?\n\nconsole.log("A");\nsetTimeout(() => console.log("B"), 0);\nPromise.resolve().then(() => console.log("C"));\nconsole.log("D");',
          options: ['A B C D', 'A C B D', 'A C D B', 'A D C B'],
          correctAnswer: 3,
          explanation: 'Sync (A, D) → microtask (C) → macrotask (B).'
        },
        {
          skill: jsSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'What is the output?\n\nconst obj = {\n  name: "JS",\n  greet() {\n    return function() {\n      return this.name;\n    };\n  }\n};\nconsole.log(obj.greet()());',
          options: ['"JS"', 'undefined', 'ReferenceError', 'window / global object value'],
          correctAnswer: 3, // Assuming loose mode or non-strict environment where global this works, or undefined if strict. Blueprint says 'D' (window/global) is correct.
          explanation: 'Normal function loses this binding when returned and called independently.'
        },
        {
          skill: jsSkill._id,
          layer: 2,
          type: 'coding',
          text: 'Write the code to log "Hello World" to the console.',
          options: [],
          correctAnswer: "console.log('hello world')",
          explanation: 'Standard output logging. exact match required (case insensitive).'
        }
      );
    }

    if (reactSkill) {
      questions.push(
        {
          skill: reactSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'What is the virtual DOM?',
          options: ['A direct copy of the real DOM', 'A lightweight JavaScript representation of the DOM', 'A browser plugin', 'None of the above'],
          correctAnswer: 1,
          explanation: 'The virtual DOM is a programming concept where a virtual representation of a UI is kept in memory.'
        },
        {
          skill: reactSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'Which hook is used for side effects in React?',
          options: ['useState', 'useContext', 'useEffect', 'useReducer'],
          correctAnswer: 2,
          explanation: 'useEffect is designed to handle side effects like data fetching or subscriptions.'
        },
         {
          skill: reactSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'What is JSX?',
          options: ['JavaScript XML', 'Java Syntax Extension', 'JSON Xylophone', 'None'],
          correctAnswer: 0,
          explanation: 'JSX stands for JavaScript XML.'
        }
      );
    }

    if (reactSkill) {
      questions.push(
        {
          skill: reactSkill._id,
          layer: 2,
          type: 'coding',
          text: 'Return the string "hello world" from a function.',
          options: [],
          correctAnswer: 'hello world',
          explanation: 'Normalize to lowercase, exact match.'
        },
        {
          skill: reactSkill._id,
          layer: 3,
          type: 'project',
          text: 'Provide a GitHub repository URL for a simple Todo app.',
          options: [],
          correctAnswer: '',
          explanation: 'Project is manually reviewed. URL is required.'
        }
      );
    }

    if (nodeSkill) {
      questions.push(
        {
          skill: nodeSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'What is Node.js?',
          options: ['A framework', 'A library', 'A JavaScript runtime', 'A database'],
          correctAnswer: 2,
          explanation: 'Node.js is a JavaScript runtime built on Chrome\'s V8 JavaScript engine.'
        },
        {
          skill: nodeSkill._id,
          layer: 1,
          type: 'mcq',
          text: 'Which module is used for file operations in Node.js?',
          options: ['http', 'fs', 'path', 'os'],
          correctAnswer: 1,
          explanation: 'The fs (File System) module provides an API for interacting with the file system.'
        }
      );
    }

    if (nodeSkill) {
      questions.push(
        {
          skill: nodeSkill._id,
          layer: 2,
          type: 'coding',
          text: 'Return the number 42 from a function.',
          options: [],
          correctAnswer: '42',
          explanation: 'Exact output expected.'
        },
        {
          skill: nodeSkill._id,
          layer: 3,
          type: 'project',
          text: 'Provide a GitHub repository URL for a CLI that prints "Hello".',
          options: [],
          correctAnswer: '',
          explanation: 'Project is manually reviewed.'
        }
      );
    }

    await Question.insertMany(questions);
    res.json({ msg: 'Questions seeded', count: questions.length });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};
