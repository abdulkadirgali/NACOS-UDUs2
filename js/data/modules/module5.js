export const module5 = {
    slug: 'module-5-python-data-types',
    trackSlug: 'python-foundations',
    module: 'Module 5: Data Types & Casting',
    title: '5. Python Data Types, Type Inspection (type), Casting & Mutability',
    duration: '30 mins',
    xp: 100,
    cohortDate: 'Week 3 • Lecture 5',
    objectives: [
        'Understand why data types matter and inspect any object using type().',
        'Master numeric types (int, float, complex), text (str), Boolean (bool), and None.',
        'Recognize collection types (list, tuple, set, dict) at a beginner level.',
        'Convert between strings, integers, and floats safely using explicit type casting.',
        'Distinguish between mutable (changeable) and immutable (unchangeable) objects.',
    ],
    sections: [
        {
            heading: '5.1 Primitive Data Types: Numbers, Text, Booleans & None',
            paragraphs: [
                'Every value in Python belongs to a specific category called a Data Type, which tells Python how much memory to reserve and what actions are allowed on that value. You can check the exact data type of any variable or value anytime using Python’s built-in type() function.',
                'Python’s core single-value data types are: (1) Integer (int): whole numbers without decimals like 42 or -7; (2) Float (float): decimal numbers like 3.85 or 99.0; (3) Complex (complex): scientific numbers with an imaginary part written with j, like 2 + 3j; (4) String (str): text enclosed in single or double quotes like "Sokoto"; (5) Boolean (bool): logical truth values True or False (always capitalized); and (6) NoneType (None): a special value representing "nothing" or "empty" (capital N, no quotes).',
            ],
            code: `# Inspecting Python's core primitive data types
age = 21                        # int
gpa = 4.75                      # float
z = 3 + 4j                      # complex
campus = "UDUS Main Campus"     # str
is_graduated = False            # bool
middle_name = None              # NoneType (intentionally empty)

print(type(age))                # <class 'int'>
print(type(gpa))                # <class 'float'>
print(type(is_graduated))       # <class 'bool'>
print(type(middle_name))        # <class 'NoneType'>`,
        },
        {
            heading: '5.2 Overview of Collection Types & Implicit vs. Explicit Conversion',
            paragraphs: [
                'Beyond single values, Python also provides four built-in collection types for grouping multiple items together (which we will master deeply in Module 11): Lists [1, 2, 3] (ordered and changeable), Tuples (1, 2, 3) (ordered but locked), Sets {1, 2, 3} (unique unordered items), and Dictionaries {"name": "Ali"} (key-value pairs).',
                'Type Conversion (Casting): Sometimes Python converts types automatically for you—called Implicit Conversion. For example, when you add an int and a float (5 + 2.5), Python automatically upgrades the result to a float (7.5) so you do not lose the decimal! Other times, YOU must convert types manually—called Explicit Conversion (or Type Casting)—using int(), float(), str(), or bool(). For instance, if a price arrives as text "1500", you must cast it with int("1500") before adding tax!',
            ],
            code: `# 1. Implicit Conversion (Python upgrades int + float automatically)
result = 10 + 2.5
print(result, type(result))     # Output: 12.5 <class 'float'>

# 2. Explicit Conversion (Type Casting)
raw_score = "88"                # str (cannot do math yet!)
numeric_score = int(raw_score)  # Explicitly cast to int
print(numeric_score + 12)       # Output: 100

price = 4500
receipt = "Total NGN: " + str(price)  # Cast int to str to join with +
print(receipt)                  # Output: Total NGN: 4500`,
        },
        {
            heading: '5.3 Mutable vs. Immutable Objects',
            paragraphs: [
                'Every object in Python is either Immutable (cannot be modified in place after creation) or Mutable (can be changed in place without creating a brand-new object).',
                'Numbers (int, float), Strings (str), Booleans (bool), and Tuples are Immutable. If you change a string or number variable, Python actually creates a brand-new object in memory with a new id(). In contrast, Lists, Dictionaries, and Sets are Mutable—you can add, remove, or edit items inside them while keeping the exact same object in memory!',
            ],
            code: `# Immutable example: changing an int creates a NEW object in memory
num = 10
print("Before:", id(num))
num = num + 1
print("After: ", id(num))   # Different memory ID!

# Mutable example: modifying a list keeps the SAME object in memory
scores = [70, 80]
print("List before:", id(scores))
scores.append(90)           # Adds 90 directly into the existing list
print("List after: ", id(scores))   # Exact same memory ID!`,
        },
    ],
    labTask: 'Create a file named types_and_casting_lab.py. (1) Create one variable each for int, float, str, bool, and None, and print each value alongside its type(). (2) Create a string variable str_price = "2500" and a float variable discount = 350.50. Convert str_price using float(str_price), subtract the discount, and print the final amount. (3) Create a list called courses = ["CSC101", "MTH101"], print its id(), append "PHY101" using courses.append("PHY101"), and print its id() again to verify that lists are mutable!',
    summaryParagraphs: [
        'In Module 5, we took a comprehensive tour of Python’s type system, exploring how Python classifies different kinds of data, converts between types, and manages changes in memory. Every value in a Python program is an object with a specific Data Type, which determines both how the data is stored and which operations can be performed on it. Using the built-in type() function, programmers can inspect any variable at any time to confirm its exact class. We examined Python’s core primitive types: integers (int) for whole numbers, floating-point numbers (float) for decimals, complex numbers (complex) for scientific math, strings (str) for quoted text, Booleans (bool) for True/False logic, and NoneType (None) to represent the intentional absence of a value. We also previewed Python’s four built-in collection types—lists, tuples, sets, and dictionaries—which store groups of related items.',
        'Next, we distinguished between Implicit Conversion and Explicit Type Casting. During arithmetic involving mixed numeric types—such as adding an integer to a float—Python performs implicit conversion automatically, promoting the result to a float so fractional precision is preserved. However, when data arrives in an incompatible format, such as numbers trapped inside quotation marks as strings ("88"), Python refuses to perform arithmetic automatically to avoid guesswork. Instead, programmers apply explicit type casting using built-in functions like int(), float(), str(), and bool() to convert values intentionally before processing or displaying them.',
        'Finally, we introduced one of Python’s most important foundational concepts: the difference between Immutable and Mutable objects. Immutable objects—including integers, floats, strings, Booleans, and tuples—cannot be altered once created in memory; assigning a modified value creates a brand-new object at a different memory address, as confirmed by id(). Mutable objects—such as lists, dictionaries, and sets—allow their internal contents to be updated, appended, or removed in place while retaining the exact same memory identity. Mastering data types, safe type conversion, and mutability equips you to handle user input and numerical formulas without runtime TypeError crashes in Module 6 and Module 7.',
    ],
    quiz: [
        {
            question: 'Which special value in Python represents "nothing" or an intentionally empty variable?',
            options: ['empty', 'null', 'None', '0'],
            correctIndex: 2,
            explanation: 'Python uses None (capital N, no quotation marks) to represent an empty or missing value.',
        },
        {
            question: 'What happens when you add an integer and a float in Python, such as 4 + 1.5?',
            options: [
                'Python raises a TypeError',
                'Python implicitly converts the result to a float (5.5)',
                'Python chops off the decimal and returns 5',
                'Python turns it into a string "41.5"',
            ],
            correctIndex: 1,
            explanation: 'Python performs implicit type conversion, upgrading the result to a float (5.5) so decimal accuracy is kept.',
        },
        {
            question: 'Which group of Python data types is IMMUTABLE (cannot be changed in place after creation)?',
            options: [
                'int, float, str, bool, and tuple',
                'list, dict, and set',
                'Only lists and dictionaries',
                'All Python objects are mutable',
            ],
            correctIndex: 0,
            explanation: 'Numbers, strings, Booleans, and tuples are immutable; lists, dictionaries, and sets are mutable.',
        },
        {
            question: 'If total = 500 (an int), how do you join it with text using + like "Balance: " + ___?',
            options: ['int(total)', 'str(total)', 'float(total)', 'bool(total)'],
            correctIndex: 1,
            explanation: 'You must explicitly cast the integer to a string using str(total) before concatenating with +.',
        },
    ],
};
