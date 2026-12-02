export const module3 = {
    slug: 'module-3-syntax-and-pep8',
    trackSlug: 'python-foundations',
    module: 'Module 3: Syntax & Style',
    title: '3. Python Syntax, Indentation, Docstrings & the PEP 8 Style Guide',
    duration: '25 mins',
    xp: 100,
    cohortDate: 'Week 2 • Lecture 3',
    objectives: [
        'Understand what syntax means in programming and why punctuation matters.',
        'Master Python indentation (4 spaces) and understand how code blocks work.',
        'Write single-line comments (#) and multi-line docstrings (""" """).',
        'Recognize Python reserved keywords and strict case-sensitivity rules.',
        'Apply PEP 8 naming and formatting rules so your code looks professional.',
    ],
    sections: [
        {
            heading: '3.1 What is Syntax? (The Grammar Rules of Python)',
            paragraphs: [
                'In human languages like English, grammar rules determine whether a sentence makes sense. If someone writes "Eat apple I yesterday," you might still guess what they mean. Programming languages, however, have zero tolerance for broken grammar. Every programming language has strict grammar rules called Syntax.',
                'If you forget a closing parenthesis, misspell a command, or indent a line unevenly, Python stops immediately and displays a SyntaxError or IndentationError. Never feel discouraged when you see a syntax error—even senior software engineers trigger them daily! Learning to read the error line number and fix small typos is a core programming superpower.',
            ],
        },
        {
            heading: '3.2 Indentation: How Python Groups Blocks of Code',
            paragraphs: [
                'In older programming languages like C, Java, or JavaScript, programmers wrap groups of related instructions inside curly braces { }. Python’s creator wanted code to look clean and clutter-free, so Python removed curly braces completely and replaced them with Indentation—blank spaces at the start of a line.',
                'Whenever a line ends with a colon : (such as an if-statement, loop, or function), the lines belonging inside that block MUST be pushed to the right by 4 spaces. If one line inside the same block has 4 spaces and the next line has 2 spaces or 5 spaces, Python raises an IndentationError. Always use 4 spaces per level (Visual Studio Code automatically inserts 4 spaces when you press the Tab key).',
            ],
            code: `# Correct 4-space indentation inside a code block
attendance_rate = 85

if attendance_rate >= 75:
    print("You are eligible to sit for the exam.")
    print("Keep up the good attendance!")
else:
    print("Warning: Attendance is below 75%.")`,
        },
        {
            heading: '3.3 Comments (#), Docstrings (""" """), Case Sensitivity & PEP 8',
            paragraphs: [
                'Professional programmers write code not just for computers, but for other humans who will read or maintain that code months later. Beyond single-line # comments, Python supports multi-line documentation strings called Docstrings, wrapped in triple double-quotes """ ... """ at the top of a file or function to describe its overall purpose.',
                'Case Sensitivity & Keywords: Python treats uppercase and lowercase letters as completely different characters—meaning total, Total, and TOTAL are three separate names. Python also reserves ~35 special words called Keywords (such as if, else, while, for, True, False, None, def, class) that have built-in meanings, so you cannot use them as your own variable names.',
                'PEP 8 Style Guide: PEP 8 is Python’s official rulebook for clean, readable code. Its top rules include: (1) use 4 spaces for indentation, (2) keep lines under 79 characters, (3) name variables and functions using lowercase words separated by underscores (snake_case, like exam_score), and (4) put a single space around operators like = and +.',
            ],
            code: `"""
Program: Exam Eligibility Checker
Description: Demonstrates docstrings, PEP 8 snake_case, and clean spacing.
"""

# PEP 8 recommends snake_case (lowercase with underscores)
minimum_pass_mark = 70
student_score = 82

# Clean spacing around operators (=, >=) makes code effortless to read
if student_score >= minimum_pass_mark:
    print("Result: Passed!")`,
        },
    ],
    labTask: 'Create a file named clean_style_lab.py. At the very top, write a 3-line docstring using triple quotes (""" ... """) describing your program. Below it, create two snake_case variables (course_code = "CSC101" and test_score = 76) with clean spaces around the = sign. Write an if/else block using exact 4-space indentation that prints "Passed" if test_score >= 70, and "Retake" otherwise. Run the file to verify zero IndentationErrors!',
    summaryParagraphs: [
        'In Module 3, we explored the structural grammar—known as syntax—that keeps Python programs clear, predictable, and bug-free. Just as spoken languages rely on punctuation and grammar rules to communicate meaning, Python enforces strict syntax rules so the interpreter can execute instructions without ambiguity. Whenever a rule is broken, Python halts execution and reports a SyntaxError or IndentationError along with the exact line number, guiding you directly to the mistake.',
        'One of Python’s most distinctive features is its use of whitespace indentation rather than curly braces { } to define code blocks. Whenever a statement introduces a new block with a colon (:), all instructions belonging inside that block must be indented consistently by 4 spaces. Mixing uneven spacing within the same block triggers an IndentationError, ensuring that every Python program maintains a clean, visually structured layout.',
        'We also examined how developers document their work and follow community standards. While single-line comments begin with #, multi-line explanations at the top of scripts or functions are written as docstrings enclosed in triple quotes (""" """). In addition, learners must respect Python’s strict case sensitivity (where score and Score are distinct identifiers) and avoid naming variables after reserved Python keywords such as if, else, True, or class.',
        'Finally, we introduced PEP 8, Python’s official style guide used by software teams worldwide. Following PEP 8—using 4-space indentation, naming variables in lowercase snake_case (such as student_average), and placing single spaces around operators—transforms messy beginner scripts into clean, professional code that any developer can read effortlessly.',
    ],
    quiz: [
        {
            question: 'How does Python group lines of code inside an if-statement or loop block?',
            options: [
                'By wrapping them in curly braces { }',
                'By indenting every line in the block consistently by 4 spaces',
                'By writing START and STOP at the ends',
                'By putting every line in quotation marks',
            ],
            correctIndex: 1,
            explanation: 'Python uses consistent 4-space indentation after a colon (:) to define code blocks.',
        },
        {
            question: 'Which variable name follows the official PEP 8 style guide?',
            options: ['ExamScore', 'exam_score', 'exam-score', '2nd_exam'],
            correctIndex: 1,
            explanation: 'PEP 8 specifies snake_case (lowercase words separated by underscores) for variable names.',
        },
        {
            question: 'What are multi-line descriptions wrapped in triple quotes (""" ... """) at the top of a file called?',
            options: ['Hashtags', 'Docstrings', 'Keywords', 'Integers'],
            correctIndex: 1,
            explanation: 'Triple-quoted multi-line descriptions are called docstrings (documentation strings).',
        },
        {
            question: 'Why are you NOT allowed to name a variable "if" or "True" in Python?',
            options: [
                'They are too short',
                'They are reserved Python keywords that already have special built-in meanings',
                'Variables cannot contain vowels',
                'They cause the monitor to turn off',
            ],
            correctIndex: 1,
            explanation: 'Reserved keywords are protected words used by Python’s own syntax and cannot be used as variable names.',
        },
    ],
};
