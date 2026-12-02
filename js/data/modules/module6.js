export const module6 = {
    slug: 'module-6-operators-and-expressions',
    trackSlug: 'python-foundations',
    module: 'Module 6: Operators & Expressions',
    title: '6. Operators & Expressions: Arithmetic, Comparison, Logical & Precedence',
    duration: '30 mins',
    xp: 100,
    cohortDate: 'Week 3 • Lab 6',
    objectives: [
        'Use arithmetic operators including +, -, *, /, //, %, and **.',
        'Update variables efficiently using augmented assignment operators.',
        'Compare values using ==, !=, >, <, >=, and <=.',
        'Combine conditions with and, or, and not.',
        'Apply membership, identity, and operator precedence rules.',
    ],
    sections: [
        {
            heading: '6.1 Arithmetic Operators and Augmented Assignment',
            paragraphs: [
                'An operator is a symbol that tells Python to perform an action, while an expression combines values and operators to produce a result. Arithmetic operators perform mathematical calculations: + adds values, - subtracts values, * multiplies values, / performs true division and returns a float, // performs floor division and rounds the result down, % finds a remainder, and ** raises a number to a power.',
                'Python also provides augmented assignment operators that update a variable and assign the result back to the same variable. For example, score += 5 is shorter and clearer than score = score + 5. The same pattern works with -=, *=, /=, %=, and **=.',
            ],
            code: `# Arithmetic operators
a = 17
b = 5

print(a + b)       # 22
print(a - b)       # 12
print(a * b)       # 85
print(a / b)       # 3.4
print(a // b)      # 3
print(a % b)       # 2
print(a ** 2)      # 289

# Augmented assignment
balance = 1000
balance += 250     # balance = balance + 250
balance -= 100     # balance = balance - 100
print(balance)     # 1150`,
        },
        {
            heading: '6.2 Comparison and Logical Operators',
            paragraphs: [
                'Comparison operators compare two values and produce a Boolean result: True or False. == checks whether values are equal, != checks whether they are not equal, > means greater than, < means less than, >= means greater than or equal to, and <= means less than or equal to.',
                'Logical operators combine multiple Boolean checks. The and operator returns True only when both operands are True. The or operator returns True when at least one operand is True. The not operator reverses a Boolean value. Parentheses make complex conditions easier to read and prevent unintended precedence.',
            ],
            code: `exam_score = 75
attendance = 80

print(exam_score == 75)
print(exam_score != 70)
print(exam_score >= 70)
print(exam_score >= 70 and attendance >= 75)
print(exam_score >= 80 or attendance >= 75)
print(not (exam_score < 70))`,
        },
        {
            heading: '6.3 Membership, Identity and Operator Precedence',
            paragraphs: [
                'The membership operators check whether an item is present in a sequence or collection: in returns True when the item is found, and not in returns True when it is absent. The identity operators is and is not test whether two names refer to the exact same object, rather than merely having equal values.',
                'Operator precedence determines the order in which Python evaluates an expression. Parentheses are evaluated first, followed by exponentiation; multiplication, division, floor division, and modulus come next. Addition and subtraction follow, then comparison and membership operators, then not, and, and finally or. Use parentheses whenever grouping may be unclear.',
            ],
            code: `courses = ["CSC101", "MTH101", "PHY101"]
print("CSC101" in courses)       # True
print("GST101" not in courses)   # True

middle_name = None
print(middle_name is None)       # True

print(10 + 4 * 2 ** 2)           # 26
print((10 + 4) * 2 ** 2)         # 56`,
        },
    ],
    labTask: 'Create a file named operators_lab.py. (1) Build a simple interest calculator using principal = 50000, rate = 5, and time = 2 with the formula interest = (principal * rate * time) / 100. (2) Write an expression using modulus (%) to check if number = 44 is even and print the result. (3) Create registered_courses = ["CSC101", "GST101"] and print whether "CSC101" is registered.',
    summaryParagraphs: [
        'In Module 6, we studied the operators and expressions that enable Python programs to calculate values, compare data, and evaluate logic. Arithmetic operators handle addition, subtraction, multiplication, division, floor division, remainders, and exponentiation. Augmented assignment operators such as += and *= combine an operation with reassignment, making numeric updates concise and easier to read.',
        'We then examined comparison operators, which evaluate relationships and return Boolean values. Equal-to (==) and not-equal-to (!=) compare values, while greater-than and less-than operators test ordering. Logical operators combine those comparisons: and requires every condition to be True, or requires at least one condition to be True, and not reverses a Boolean result.',
        'Membership and identity operators provide additional checks. The in and not in operators test collections and sequences, whereas is and is not test whether two variables refer to the same object. Python precedence rules decide how mixed expressions are evaluated, but parentheses should be used to make the intended order explicit.',
    ],
    quiz: [
        {
            question: 'What is the result of 17 // 5 in Python?',
            options: ['3', '3.4', '2', '17'],
            correctIndex: 0,
            explanation: 'The // operator performs floor division, which discards the fraction and returns 3.',
        },
        {
            question: 'What does the expression 65 >= 70 and 65 >= 60 evaluate to?',
            options: ['True', 'False', '65', '70'],
            correctIndex: 1,
            explanation: 'The and operator requires both sides to be True. The first comparison is False, so the expression is False.',
        },
        {
            question: 'Which operator checks whether "Python" is inside a list?',
            options: ['is', 'in', '==', '%'],
            correctIndex: 1,
            explanation: 'The membership operator in checks whether an item exists in a sequence or collection.',
        },
        {
            question: 'What does 10 + 4 * 2 ** 2 evaluate to?',
            options: ['56', '26', '36', '18'],
            correctIndex: 1,
            explanation: 'Exponentiation runs first (2 ** 2 = 4), then multiplication (4 * 4 = 16), and finally addition (10 + 16 = 26).',
        },
    ],
};
