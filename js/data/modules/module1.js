export const module1 = {
    slug: 'module-1-intro-to-programming',
    trackSlug: 'python-foundations',
    module: 'Module 1: Foundations of Python',
    title: '1. Complete Guide to Programming, Python & Your First Code (print)',
    duration: '25 mins',
    xp: 100,
    cohortDate: 'Week 1 • Lecture 1',
    diagram: 'execution-flow',
    objectives: [
        'Understand what computer programming is and why computers require exact instructions.',
        'Differentiate between machine language (binary), low-level languages, and high-level languages.',
        'Explain how the Python Interpreter translates and executes .py files line by line.',
        'Master the built-in print() command for displaying text, numbers, calculations, and multiple values.',
        'Use comments (#) to document code clearly and avoid common beginner syntax errors.',
    ],
    sections: [
        {
            heading: '1.1 What is Computer Programming?',
            paragraphs: [
                'Many beginners assume that programming is mysterious math reserved only for geniuses. In reality, computer programming is simply the art of giving clear, logical, step-by-step instructions to a machine so it can perform a task for you. Think about how you would explain making a cup of tea to someone who has never been inside a kitchen before. You cannot just say "make tea." You have to break it down: Step 1, fill the kettle with water; Step 2, switch on the stove; Step 3, wait until the water boils; Step 4, pour the hot water into a cup containing a teabag.',
                'Computers work the exact same way—except they are even stricter. A computer processor can perform billions of calculations every second, yet it has zero common sense or intuition. If you skip a step, spell a command wrong, or forget a punctuation mark, the computer will stop and ask you to fix your instruction. Learning to code simply means learning how to break big problems into tiny, unambiguous steps that a computer can follow.',
            ],
        },
        {
            heading: '1.2 High-Level vs. Low-Level Languages & Why Python Exists',
            paragraphs: [
                'At the hardware level, computers only understand electricity switched ON (represented as 1) or OFF (represented as 0). This language of 1s and 0s is called Machine Code or Binary. Imagine trying to write a mobile banking app by typing millions of 1s and 0s—one single wrong digit would break the entire program, and finding that mistake would take days!',
                'To make programming human-friendly, computer scientists created High-Level Programming Languages that look and read much closer to human English. Python was created in 1991 by a Dutch programmer named Guido van Rossum with one clear philosophy: code should be easy to read, clean, and enjoyable to write. Instead of confusing symbols, Python uses everyday English words like print, if, else, for, and while. Behind the scenes, a special translator program called the Python Interpreter reads your English-like Python code and converts it into machine instructions that your computer processor can execute.',
            ],
        },
        {
            heading: '1.3 Making Python Talk: Deep Dive into print()',
            paragraphs: [
                'Every great journey in programming starts with making the computer display a message on your screen. In Python, the built-in command that displays output on your screen is called print(). Notice two critical details about how print() is written: first, the word print must be written in all lowercase letters (writing Print or PRINT will cause an error because Python is strictly case-sensitive); second, print is immediately followed by opening and closing parentheses ( ). Whatever you place inside those parentheses gets displayed on your screen.',
                'Rule A — Wrapping Text in Quotation Marks (Strings): Whenever you want Python to print words, names, or sentences, you MUST wrap that text inside double quotation marks (" ") or single quotation marks (\' \'). Programmers call text inside quotes a String. The quotation marks tell Python: "Do not treat these words as commands or math; just display these exact letters on the screen!"',
                'Rule B — Printing Numbers and Math Without Quotes: If you want Python to display a number or calculate an arithmetic problem, do NOT put quotation marks around it. When you write print(25 + 15), Python sees numbers without quotes, solves the math, and displays 40. If you accidentally wrap it in quotes like print("25 + 15"), Python treats it as plain text and literally displays 25 + 15 without solving it!',
                'Rule C — Combining Multiple Items & Writing Comments (#): You can print words and numbers together on the same line by separating them with a comma , inside print(). Python automatically adds a neat space between each item. Finally, any line starting with the hash symbol # is a Comment—a note written for human programmers that Python completely ignores when running the program.',
            ],
            code: `# Lines starting with # are comments. Python ignores them completely!

# 1. Printing Text (Strings) - Always use quotation marks (" " or ' ')
print("Hello, World!")
print('Welcome to your very first Python lesson!')
print("Learning step by step makes coding easy.")

# 2. Printing Numbers & Math - Do NOT use quotation marks
print(2026)
print(25 + 15)          # Output: 40 (Python solves the addition)
print(12 * 5)           # Output: 60 (* is used for multiplication)

# 3. Spot the difference: With Quotes vs. Without Quotes
print("25 + 15")        # Output: 25 + 15 (treated as plain text)
print(25 + 15)          # Output: 40 (treated as a math calculation)

# 4. Combining text and numbers cleanly using commas
print("Student Level:", 100, "| Target Score:", 95)
# Output: Student Level: 100 | Target Score: 95`,
        },
    ],
    labTask: 'Open your code editor and create a file named hello_python.py. Inside it, write 5 print() statements: (1) a greeting wrapped in double quotes, (2) a motivational quote wrapped in single quotes, (3) a math calculation like print(45 + 55) without quotes, (4) the exact same calculation wrapped in quotes print("45 + 55") so you can observe the difference on your screen, and (5) a full sentence combining words and numbers separated by commas. Add at least two # comments explaining what your lines do, then run the file in your terminal using: python hello_python.py',
    summaryParagraphs: [
        'In this foundational module, we explored what computer programming truly means and how Python bridges the gap between human thinking and computer hardware. At its core, computer programming is the practice of breaking a complex goal down into small, logical, unambiguous instructions that a machine can execute step by step. Unlike human beings, computers do not possess intuition or common sense; they follow instructions with 100% literal precision. Because computer processors only understand binary machine code made up of endless sequences of 1s and 0s, writing software directly in machine language would be slow, exhausting, and prone to human error. High-level programming languages solve this problem by allowing developers to write instructions using readable words and structured grammar.',
        'Python, created by Guido van Rossum and first released in 1991, was specifically designed to prioritize clarity, readability, and simplicity. Rather than forcing beginners to memorize cryptic symbols, Python relies on clean English keywords and straightforward formatting. When you save your Python instructions inside a source code file ending with the .py extension and run it, the Python Interpreter reads your file sequentially from top to bottom—executing line 1 first, followed by line 2, line 3, and so on—translating your human-readable code into machine instructions in real time. Because Python is an interpreted language, beginners can test ideas immediately and see instant feedback on their screens.',
        'Our primary tool for communicating with the user in this module is Python’s built-in print() function, which acts as the program’s voice by displaying messages, numbers, and calculation results directly onto the console screen. Mastering print() requires remembering three essential rules. First, Python is strictly case-sensitive, meaning built-in commands like print() must always be typed in lowercase letters; writing Print() or PRINT() triggers a NameError. Second, whenever you want Python to display words, names, or sentences—known in programming as Strings—you must enclose them inside matching double quotation marks (" ") or single quotation marks (\' \'). Forgetting a closing quotation mark causes a SyntaxError because Python cannot tell where your text ends.',
        'Third, numbers and mathematical expressions must be written without quotation marks whenever you want Python to compute an answer. Writing print(25 + 15) instructs Python to evaluate the arithmetic and output 40, whereas wrapping the expression in quotes as print("25 + 15") instructs Python to treat the characters as literal text and display 25 + 15 unchanged. Furthermore, separating multiple items with commas inside a single print() statement allows you to combine text and numbers seamlessly with automatic spacing. Finally, we learned how to document our programs using comments starting with the hash symbol (#). Comments are ignored by the Python Interpreter during execution, serving purely as helpful explanations for yourself and fellow programmers reading your code later.',
    ],
    quiz: [
        {
            question: 'Why did computer scientists invent high-level programming languages like Python?',
            options: [
                'Because computers prefer reading English novels',
                'Because writing programs directly in binary 1s and 0s is too difficult and error-prone for humans',
                'Because Python does not require a computer processor',
                'Because binary only works on mobile phones',
            ],
            correctIndex: 1,
            explanation: 'High-level languages let humans write readable instructions, which an interpreter translates into binary 1s and 0s.',
        },
        {
            question: 'In what order does the Python Interpreter execute instructions inside a .py file?',
            options: [
                'From bottom to top',
                'In random order',
                'From top to bottom, one line at a time',
                'Only lines that contain numbers',
            ],
            correctIndex: 2,
            explanation: 'Python executes scripts sequentially from the top line down to the bottom line.',
        },
        {
            question: 'What exact output appears on the screen when you run: print("10 + 20")?',
            options: ['30', '10 + 20', '1020', 'SyntaxError'],
            correctIndex: 1,
            explanation: 'Because "10 + 20" is wrapped in quotation marks, Python treats it as a text string and prints 10 + 20 literally.',
        },
        {
            question: 'What happens if you write PRINT("Hello") with capital letters in Python?',
            options: [
                'It prints HELLO in uppercase',
                'It raises a NameError because Python is case-sensitive and requires lowercase print()',
                'It prints Hello twice',
                'It ignores the line',
            ],
            correctIndex: 1,
            explanation: 'Python is case-sensitive; print() must be written in lowercase.',
        },
        {
            question: 'What is the purpose of starting a line with the # symbol in Python?',
            options: [
                'To make the text bold on screen',
                'To write a human-readable comment that Python completely ignores when running the code',
                'To pause the program for 5 seconds',
                'To multiply two numbers',
            ],
            correctIndex: 1,
            explanation: 'The # character creates a comment for humans; the Python Interpreter skips it.',
        },
    ],
};
