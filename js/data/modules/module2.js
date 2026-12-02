export const module2 = {
    slug: 'module-2-dev-environment',
    trackSlug: 'python-foundations',
    module: 'Module 2: Environment Setup',
    title: '2. Setting Up Your Python Development Environment (Python, Terminal & VS Code)',
    duration: '25 mins',
    xp: 100,
    cohortDate: 'Week 1 • Lab 2',
    objectives: [
        'Understand the difference between the Python Interpreter and a Code Editor.',
        'Install Python 3 properly and configure the system PATH variable.',
        'Run Python commands from the terminal and verify your installation.',
        'Compare the Python Interactive Shell (REPL) with saved .py script files.',
        'Organize project folders cleanly inside Visual Studio Code (VS Code).',
    ],
    sections: [
        {
            heading: '2.1 The Two Essential Tools Every Python Developer Needs',
            paragraphs: [
                'Before a carpenter builds furniture, they set up a workbench with a saw and a hammer. Similarly, before you build real software, you need two distinct tools installed on your computer: (1) the Python Interpreter, and (2) a Code Editor.',
                'Many beginners confuse these two tools, so let us separate them clearly. The Python Interpreter (downloaded from python.org) is the engine that actually understands and runs your Python code—without it, your computer does not know what print() means. A Code Editor (such as Visual Studio Code, PyCharm, or Python’s built-in IDLE) is simply the smart notepad where you type, color-code, and save your Python files. You write your code inside the Code Editor, and the Python Interpreter executes it.',
            ],
        },
        {
            heading: '2.2 Installing Python & Understanding System PATH',
            paragraphs: [
                'To install Python on Windows, macOS, or Linux, visit the official website python.org and download the latest Python 3 installer. During installation on Windows, you will see a small checkbox at the bottom of the first screen that says "Add python.exe to PATH". Checking this box is critical!',
                'What is PATH? Think of PATH as your computer’s quick-dial contact list. When you open your terminal (Command Prompt or PowerShell on Windows, Terminal on Mac/Linux) and type the word python, your operating system searches its PATH contact list to find where python.exe is saved. If Python was added to PATH, your terminal immediately launches Python from any folder. If PATH was skipped, your terminal displays an error saying "python is not recognized as an internal or external command."',
            ],
            code: `# Open your computer's Terminal (Command Prompt / PowerShell) and type:
python --version

# Expected output (your version number may be 3.12, 3.13, etc.):
# Python 3.12.4`,
        },
        {
            heading: '2.3 Interactive Shell (>>>) vs. Saved Script Files (.py)',
            paragraphs: [
                'There are two ways to run Python code on your computer: the Interactive Shell (also called REPL) and Script Files (.py).',
                'Method 1 — The Interactive Shell: If you open your terminal, type python by itself, and press Enter, you will see three greater-than symbols: >>>. This is Python’s Interactive Shell—a live scratchpad where you can type a single line like 2 + 2, press Enter, and see 4 immediately. However, as soon as you close the terminal, everything you typed in the >>> shell disappears! To leave the interactive shell and return to your normal terminal, type exit() and press Enter.',
                'Method 2 — Saved Script Files (.py): For real programs with multiple lines, you open Visual Studio Code, create a file ending with the .py extension (for example, welcome.py), write all your instructions, save the file (Ctrl + S), and run it from your terminal using python welcome.py. Because it is saved on your hard drive, you can edit, share, and run it as many times as you like.',
            ],
            code: `# Method 1: Inside the Interactive Shell (>>>)
>>> 10 + 15
25
>>> print("Testing live!")
Testing live!
>>> exit()

# Method 2: Running a saved .py file from your normal terminal
# (Make sure you are inside the folder where welcome.py is saved)
python welcome.py`,
        },
    ],
    labTask: 'Follow these 4 steps on your laptop: (1) Open your terminal and run "python --version" to verify your Python installation. (2) Type "python" to enter the >>> Interactive Shell, test two math expressions, and then type "exit()" to leave. (3) Create a dedicated folder on your computer named "python_bootcamp" and open it in Visual Studio Code. (4) Inside that folder, create a file named "setup_check.py" containing three print() lines confirming your environment is ready, save it, and run "python setup_check.py" in your VS Code terminal.',
    summaryParagraphs: [
        'In Module 2, we established the practical foundation required for every software developer: setting up a clean, reliable Python development environment. To write and execute Python programs effectively, your computer requires two distinct tools working together. First is the Python Interpreter, downloaded from python.org, which acts as the underlying engine that reads, translates, and executes Python instructions. Second is a Code Editor—such as Visual Studio Code (VS Code), PyCharm, or Python’s built-in IDLE—which provides a structured workspace with syntax highlighting, error indicators, and file management where you write and save your programs.',
        'A crucial concept covered in this module is configuring the system PATH variable during installation. Your operating system’s PATH acts like an address book of folders where executable programs live. When you check "Add Python to PATH" during setup, you enable your terminal (Command Prompt, PowerShell, or Bash) to recognize and launch the python command from any folder on your computer. Verifying your installation by running python --version in the terminal confirms both that Python 3 is properly installed and that your system PATH is configured accurately.',
        'We also compared the two primary workflows for executing Python code: the Interactive Shell (REPL) and saved Script Files (.py). Typing python alone into your terminal opens the Interactive Shell, identified by the >>> prompt. The Interactive Shell executes one statement at a time and displays immediate feedback, making it ideal for quick math checks or testing unfamiliar commands. However, code entered in the interactive shell is temporary and vanishes once you type exit() or close the window.',
        'In contrast, professional software development relies on saved script files ending with the .py extension. By organizing your work inside dedicated project folders, writing multi-line instructions in Visual Studio Code, saving your changes regularly, and executing the file via python filename.py, you create permanent, reusable software. Mastering how to navigate folders, manage .py files, and read basic terminal feedback prepares you to write clean, structured Python syntax starting in Module 3.',
    ],
    quiz: [
        {
            question: 'What is the difference between the Python Interpreter and a Code Editor like VS Code?',
            options: [
                'They are the exact same program with different names',
                'The Code Editor is where you write and save code, while the Python Interpreter is the engine that executes it',
                'VS Code runs code without needing Python installed',
                'The Python Interpreter is only used for designing website colors',
            ],
            correctIndex: 1,
            explanation: 'You write code inside a Code Editor (like VS Code), and the Python Interpreter translates and runs that code.',
        },
        {
            question: 'Why should you check "Add Python to PATH" when installing Python on Windows?',
            options: [
                'It doubles your computer’s internet speed',
                'It allows your terminal to recognize and run the "python" command from any directory',
                'It automatically writes code for you',
                'It deletes old files on your laptop',
            ],
            correctIndex: 1,
            explanation: 'Adding Python to PATH tells your operating system where python.exe is located so terminal commands work everywhere.',
        },
        {
            question: 'What do the three greater-than symbols (>>>) indicate in your terminal?',
            options: [
                'Your code has three syntax errors',
                'You are inside the Python Interactive Shell where you can run single lines live',
                'Your internet connection is disconnected',
                'You need to restart your laptop',
            ],
            correctIndex: 1,
            explanation: 'The >>> prompt indicates Python’s live Interactive Shell (REPL). Type exit() to return to your normal terminal.',
        },
        {
            question: 'Which file extension MUST you use when saving a Python script file?',
            options: ['.txt', '.py', '.pt', '.exe'],
            correctIndex: 1,
            explanation: 'All standard Python source code files end with the .py extension (e.g., setup_check.py).',
        },
    ],
};
