export const module4 = {
    slug: 'module-4-variables-and-constants',
    trackSlug: 'python-foundations',
    module: 'Module 4: Variables & Memory',
    title: '4. Variables, Constants, Multiple Assignment & Object References',
    duration: '25 mins',
    xp: 100,
    cohortDate: 'Week 2 • Lab 4',
    diagram: 'memory-model',
    objectives: [
        'Understand how variables store references to objects in computer memory.',
        'Create, update, and delete variables cleanly using = and del.',
        'Use multiple assignment and value unpacking in a single line.',
        'Define constants using ALL_CAPS naming conventions.',
        'Inspect memory addresses using the built-in id() function.',
    ],
    sections: [
        {
            heading: '4.1 How Variables Work in Memory (Labels & Objects)',
            paragraphs: [
                'In Module 1 and Module 3, we saw variables used to hold values. Let us now look deeper under the hood so you understand every detail of how Python manages variables. Imagine your computer’s memory (RAM) as a giant warehouse full of shelves. Whenever you create a value—such as "Sokoto" or 200—Python places that value on a shelf as an Object and attaches a sticky label (your variable name) pointing to it.',
                'When you assign a new value to an existing variable, Python simply moves the sticky label to point to the new object. If you ever want to completely remove a variable label from memory so it can no longer be used, Python provides the del keyword (for example, del temp_score). Trying to print a variable after deleting it raises a NameError because that label no longer exists.',
            ],
            code: `# Creating and updating variable labels
semester = 1
print("Current Semester:", semester)    # Output: Current Semester: 1

semester = 2                            # Moves label to 2
print("Updated Semester:", semester)    # Output: Updated Semester: 2

# Deleting a temporary variable
temp_note = "Draft"
del temp_note
# print(temp_note) -> Would raise NameError because temp_note was deleted!`,
        },
        {
            heading: '4.2 Multiple Assignment & Unpacking Values',
            paragraphs: [
                'Python allows you to assign values to multiple variables on a single clean line—a handy shortcut called Multiple Assignment. For example, if three players all start a game with 0 points, you can write player1 = player2 = player3 = 0 instead of writing three separate lines.',
                'Even better, you can assign different values to multiple variables at once by separating both sides with commas: course, credits, passed = "CSC101", 3, True. Python matches each item on the right to the corresponding variable on the left in exact order. Just make sure the count of variables on the left matches the count of values on the right!',
            ],
            code: `# 1. Assigning the exact same value to multiple variables
ca1 = ca2 = exam = 0
print(ca1, ca2, exam)           # Output: 0 0 0

# 2. Unpacking different values in one line
course_title, unit_load, grade = "Python Programming", 3, "A"
print(course_title, "-", unit_load, "Units - Grade:", grade)

# 3. Classic Python trick: Swapping two variables in one line!
a, b = 10, 20
a, b = b, a
print("a is now:", a, "| b is now:", b)  # Output: a is now: 20 | b is now: 10`,
        },
        {
            heading: '4.3 Constants by Convention & Object Identity with id()',
            paragraphs: [
                'In real-world programs, some values should never change while the program is running—such as the number of days in a week (7), the mathematical value of Pi (3.14159), or a minimum pass mark (70). A value meant to stay fixed is called a Constant. Because Python does not physically lock variables, programmers signal a constant by writing its name in ALL_CAPITAL_LETTERS with underscores (for example, MAX_STUDENTS = 150 or PASS_MARK = 70). Whenever another programmer sees ALL_CAPS, they know: "Do not overwrite this value!"',
                'Inspecting Memory with id(): Every object stored in Python’s memory has a unique numerical memory address. You can inspect that exact address using Python’s built-in id() function. If two variables point to the exact same object in memory, id(var1) and id(var2) will return the exact same number!',
            ],
            code: `# Constants use ALL_CAPS by convention
PASS_MARK = 70
DAYS_IN_WEEK = 7

# Checking unique memory identity with id()
x = 500
y = x
print("Memory ID of x:", id(x))
print("Memory ID of y:", id(y))   # Matches id(x) because y points to the same object!`,
        },
    ],
    labTask: 'Create a file named student_profile_vars.py. Define two ALL_CAPS constants (INSTITUTION = "UDUS" and PASS_MARK = 70). Next, use single-line multiple assignment to store your full_name, department, level, and target_cgpa. Print a neatly formatted profile, then create a temporary variable called scratch_pad = 999, print its memory address with id(scratch_pad), and delete it using del scratch_pad.',
    summaryParagraphs: [
        'In Module 4, we examined how Python creates, organizes, and tracks variables and constants inside your computer’s memory. Rather than thinking of variables solely as rigid containers, it is helpful to understand Python’s object-reference model: every piece of data—whether a number, piece of text, or Boolean—is stored as an object in memory, and a variable acts as a named label pointing to that object. Reassigning a variable simply moves its label to a new object, while the del keyword removes a variable label from memory altogether so that any subsequent attempt to access it triggers a NameError.',
        'We also practiced writing cleaner, more concise code using Python’s multiple assignment and unpacking features. Instead of repeating lines when initializing several variables to the same starting value, Python permits chained assignment such as x = y = z = 0. Furthermore, comma-separated unpacking allows multiple distinct values to be assigned to corresponding variables on a single line—and even makes swapping the values of two variables effortless via a, b = b, a without needing an extra temporary variable.',
        'To protect critical fixed values from accidental modification, Python developers follow the universal convention of naming constants in ALL_CAPITAL_LETTERS separated by underscores, such as PASS_MARK = 70 or TAX_RATE = 0.075. While Python technically permits reassigning uppercase names, adhering to this convention communicates clear intent to anyone reading or maintaining the codebase.',
        'Finally, we explored how Python uniquely identifies objects in memory using the built-in id() function, which returns the integer memory address of any object. Observing that two variables referencing the same object share an identical id() value reinforces how Python manages memory efficiently under the hood. With a solid command of variables, constants, naming conventions, and memory references, you are now ready to explore Python’s full family of built-in data types in Module 5.',
    ],
    quiz: [
        {
            question: 'How do Python programmers signal that a variable is a Constant whose value should NOT be changed?',
            options: [
                'By writing its name in ALL_CAPITAL_LETTERS (e.g., PASS_MARK = 70)',
                'By putting a # before the variable name',
                'By wrapping the variable name in parentheses',
                'By starting the name with a number',
            ],
            correctIndex: 0,
            explanation: 'Python programmers write constants in ALL_CAPS (e.g., MAX_ATTEMPTS = 3) to show they should remain unchanged.',
        },
        {
            question: 'What is the output of: x, y = 5, 10 followed by x, y = y, x and print(x, y)?',
            options: ['5 10', '10 5', '5 5', '10 10'],
            correctIndex: 1,
            explanation: 'Tuple unpacking swaps their values cleanly in one step, making x equal 10 and y equal 5.',
        },
        {
            question: 'What does Python’s built-in id() function return?',
            options: [
                'The student’s admission number',
                'The unique integer memory address of an object in RAM',
                'The number of lines in your file',
                'The data type of a variable',
            ],
            correctIndex: 1,
            explanation: 'id(object) returns the unique integer identifier representing the object’s location in memory.',
        },
        {
            question: 'What happens if you delete a variable using "del score" and then try to run "print(score)"?',
            options: [
                'It prints 0',
                'It prints None',
                'Python raises a NameError because the variable label no longer exists',
                'It restores the old value automatically',
            ],
            correctIndex: 2,
            explanation: 'The del statement removes the variable name completely, so referencing it afterward triggers a NameError.',
        },
    ],
};
