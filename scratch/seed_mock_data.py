"""
Seed script to populate live database with 15 mock entities across:
- 15 Teachers / Users
- 15 Classes
- 15 Students
- 15 Class Enrollments (students enrolled in classes)
- 15 Programming Tasks (with full graphs, test cases, and theory)
- 15+ Student Grades & Feedback
- Hints and Questions for tasks
"""

import json
import urllib.request
import urllib.error
import time
import sys

BASE_URL = "https://hackeps-2026-backend.vercel.app"

def api_call(path, method="GET", payload=None, token=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            content = resp.read().decode("utf-8")
            return resp.status, json.loads(content) if content else {}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            return e.code, json.loads(err_body)
        except Exception:
            return e.code, {"error": err_body}
    except Exception as e:
        return 500, {"error": str(e)}

def login_or_signup(email, password, role, full_name):
    # Try login first
    code, res = api_call("/auth/login", method="POST", payload={"email": email, "password": password})
    if code == 200:
        return res
    # Otherwise signup
    code, res = api_call("/auth/signup", method="POST", payload={
        "email": email,
        "password": password,
        "role": role,
        "full_name": full_name
    })
    if code in (200, 201):
        return res
    raise RuntimeError(f"Failed to login or signup {email}: {code} {res}")

def main():
    print("--- Starting Database Seeder ---")
    
    # 1. Create 15 Teachers
    teacher_names = [
        "Dr. Ada Lovelace", "Prof. Alan Turing", "Grace Hopper", "Donald Knuth",
        "Barbara Liskov", "Edsger Dijkstra", "Margaret Hamilton", "Ken Thompson",
        "Leslie Lamport", "Frances Allen", "John von Neumann", "Claude Shannon",
        "Dennis Ritchie", "Guido van Rossum", "Prof. Radia Perlman"
    ]
    
    teachers = []
    print("Seeding 15 Teachers...")
    for idx, name in enumerate(teacher_names, 1):
        email = f"prof.{name.lower().replace(' ', '.').replace('dr.', '').replace('prof.', '').strip('.')}@hackeps.edu"
        res = login_or_signup(email, "HackEPS2026!", "teacher", name)
        teachers.append({"user": res["user"], "token": res["token"], "name": name})
        print(f"  [{idx}/15] Teacher: {name} ({res['user']['id']})")
    
    # 2. Create 15 Classes (each teacher owns at least 1)
    class_titles = [
        "CS101: Algorithmic Foundations",
        "CS102: Data Structures & Abstract Types",
        "CS201: Discrete Mathematics & Logic",
        "CS202: Object-Oriented System Architecture",
        "CS203: Computer Systems & Assembly",
        "CS301: Design & Analysis of Algorithms",
        "CS302: Operating Systems & Concurrency",
        "CS303: Database Management Systems",
        "CS304: Computer Networks & Protocols",
        "CS305: Artificial Intelligence & Search",
        "CS401: Distributed Computing Systems",
        "CS402: Modern Compiler Engineering",
        "CS403: Cryptography & Network Security",
        "CS404: Web Engineering & Cloud Native",
        "CS405: Quantum Computing & Information"
    ]
    
    classes = []
    print("\nSeeding 15 Classes...")
    for idx, (t, title) in enumerate(zip(teachers, class_titles), 1):
        # Check if already has managed class or create new
        c_code, c_list = api_call("/classes/managed", token=t["token"])
        existing = [c for c in c_list if c["name"] == title] if c_code == 200 else []
        if existing:
            c = existing[0]
            print(f"  [{idx}/15] Class (Existing): {c['name']} (Code: {c['join_code']})")
        else:
            status, c = api_call("/classes", method="POST", payload={"name": title}, token=t["token"])
            if status not in (200, 201):
                raise RuntimeError(f"Failed to create class: {status} {c}")
            print(f"  [{idx}/15] Class (Created): {c['name']} (Code: {c['join_code']})")
        classes.append(c)

    # 3. Create 15 Students
    student_names = [
        "Alex Rivera", "Maya Chen", "Liam Tanaka", "Sophia Rossi",
        "David Kim", "Emma Watson", "Noah Al-Mansoor", "Olivia Dupont",
        "Lucas Silva", "Chloe Lefebvre", "Ethan Schmidt", "Zoe Patel",
        "Gabriel Santos", "Mia Johansson", "Julian Becker"
    ]
    
    students = []
    print("\nSeeding 15 Students...")
    for idx, name in enumerate(student_names, 1):
        email = f"student.{name.lower().replace(' ', '.')}@hackeps.edu"
        res = login_or_signup(email, "HackEPS2026!", "student", name)
        students.append({"user": res["user"], "token": res["token"], "name": name})
        print(f"  [{idx}/15] Student: {name} ({res['user']['id']})")
    
    # 4. Enroll Students into Classes (15+ Enrollments)
    print("\nEnrolling Students into Classes...")
    # Primary class: CS101 (classes[0]) will have all 15 students enrolled so analytics is rich
    primary_class = classes[0]
    for idx, s in enumerate(students, 1):
        code, res = api_call("/classes/join", method="POST", payload={"join_code": primary_class["join_code"]}, token=s["token"])
        print(f"  Enrolled {s['name']} -> {primary_class['name']} (Status: {code})")
        # Also enroll each student in their matching index class for distribution
        other_class = classes[idx - 1]
        if other_class["id"] != primary_class["id"]:
            api_call("/classes/join", method="POST", payload={"join_code": other_class["join_code"]}, token=s["token"])
    
    # 5. Create 15 Tasks in Primary Class (and some across other classes)
    tasks_data = [
        {
            "title": "Two Sum Problem",
            "concept_tag": "hash_maps",
            "theory": "Find two numbers in array that sum up to target using hash map lookup.",
            "description": "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.",
            "test_cases": [{"input": "[2,7,11,15], 9", "expected": "[0,1]"}, {"input": "[3,2,4], 6", "expected": "[1,2]"}]
        },
        {
            "title": "Valid Parentheses Matcher",
            "concept_tag": "stacks",
            "theory": "Use a LIFO stack to verify matching brackets `()`, `{}`, `[]`.",
            "description": "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid.",
            "test_cases": [{"input": "'()[]{}'", "expected": "true"}, {"input": "'(]'", "expected": "false"}]
        },
        {
            "title": "Merge Two Sorted Lists",
            "concept_tag": "linked_lists",
            "theory": "Splicing nodes of two sorted lists in non-decreasing order.",
            "description": "Merge two sorted linked lists and return it as a new sorted list.",
            "test_cases": [{"input": "[1,2,4], [1,3,4]", "expected": "[1,1,2,3,4,4]"}]
        },
        {
            "title": "Maximum Subarray (Kadane's Algorithm)",
            "concept_tag": "dynamic_programming",
            "theory": "Track current running maximum and global maximum in linear O(N) time.",
            "description": "Find the contiguous subarray with the largest sum and return its sum.",
            "test_cases": [{"input": "[-2,1,-3,4,-1,2,1,-5,4]", "expected": "6"}]
        },
        {
            "title": "Binary Tree Inorder Traversal",
            "concept_tag": "trees",
            "theory": "Left-Root-Right recursive and iterative graph traversal.",
            "description": "Given the root of a binary tree, return the inorder traversal of its nodes values.",
            "test_cases": [{"input": "[1,null,2,3]", "expected": "[1,3,2]"}]
        },
        {
            "title": "Climbing Stairs (Fibonacci)",
            "concept_tag": "dynamic_programming",
            "theory": "Number of ways to reach step N equals ways(N-1) + ways(N-2).",
            "description": "You are climbing a staircase. It takes n steps to reach the top. Each time you can climb 1 or 2 steps.",
            "test_cases": [{"input": "2", "expected": "2"}, {"input": "3", "expected": "3"}, {"input": "5", "expected": "8"}]
        },
        {
            "title": "Reverse Linked List",
            "concept_tag": "linked_lists",
            "theory": "In-place pointer reversal using previous, current, and next pointers.",
            "description": "Given the head of a singly linked list, reverse the list and return its head.",
            "test_cases": [{"input": "[1,2,3,4,5]", "expected": "[5,4,3,2,1]"}]
        },
        {
            "title": "Valid Anagram",
            "concept_tag": "hash_maps",
            "theory": "Character frequency equality check between two strings.",
            "description": "Given two strings s and t, return true if t is an anagram of s, and false otherwise.",
            "test_cases": [{"input": "'anagram', 'nagaram'", "expected": "true"}, {"input": "'rat', 'car'", "expected": "false"}]
        },
        {
            "title": "Best Time to Buy and Sell Stock",
            "concept_tag": "arrays",
            "theory": "Keep track of min price so far and maximum potential profit.",
            "description": "Maximize your profit by choosing a single day to buy one stock and choosing a different day in the future to sell that stock.",
            "test_cases": [{"input": "[7,1,5,3,6,4]", "expected": "5"}, {"input": "[7,6,4,3,1]", "expected": "0"}]
        },
        {
            "title": "Search in Rotated Sorted Array",
            "concept_tag": "binary_search",
            "theory": "Modified binary search checking which half is strictly monotonically increasing.",
            "description": "Given integer array nums sorted in ascending order and a target value, return index or -1.",
            "test_cases": [{"input": "[4,5,6,7,0,1,2], 0", "expected": "4"}, {"input": "[4,5,6,7,0,1,2], 3", "expected": "-1"}]
        },
        {
            "title": "Invert Binary Tree",
            "concept_tag": "trees",
            "theory": "Recursively swap left and right subtrees.",
            "description": "Given the root of a binary tree, invert the tree, and return its root.",
            "test_cases": [{"input": "[4,2,7,1,3,6,9]", "expected": "[4,7,2,9,6,3,1]"}]
        },
        {
            "title": "Longest Common Subsequence",
            "concept_tag": "dynamic_programming",
            "theory": "2D dynamic programming grid matching characters.",
            "description": "Given two strings text1 and text2, return the length of their longest common subsequence.",
            "test_cases": [{"input": "'abcde', 'ace'", "expected": "3"}]
        },
        {
            "title": "Dijkstra's Shortest Path",
            "concept_tag": "graphs",
            "theory": "Greedy priority queue relaxation of shortest weighted path.",
            "description": "Compute shortest path costs from source node to all reachable nodes.",
            "test_cases": [{"input": "edges=[[0,1,4],[0,2,2],[2,1,1]], src=0", "expected": "[0,3,2]"}]
        },
        {
            "title": "Coin Change Problem",
            "concept_tag": "dynamic_programming",
            "theory": "Minimum coin combinations using bottom-up tabulations.",
            "description": "Return the fewest number of coins that you need to make up that amount.",
            "test_cases": [{"input": "coins=[1,2,5], amount=11", "expected": "3"}]
        },
        {
            "title": "LRU Cache Architecture",
            "concept_tag": "data_structures",
            "theory": "Hash Map with Doubly Linked List for O(1) get and put.",
            "description": "Design a data structure that follows the constraints of a Least Recently Used (LRU) cache.",
            "test_cases": [{"input": "capacity=2, put(1,1), put(2,2), get(1)", "expected": "1"}]
        }
    ]
    
    tasks = []
    primary_teacher = teachers[0]
    print(f"\nSeeding 15 Tasks in {primary_class['name']}...")
    
    # Check existing tasks in primary class
    t_code, t_list = api_call(f"/classes/{primary_class['id']}", token=primary_teacher["token"])
    existing_tasks = t_list.get("tasks", []) if t_code == 200 else []
    
    starter_graph_mock = {
        "nodes": [
            {"id": "n1", "type": "input", "data": {"label": "Input Data"}},
            {"id": "n2", "type": "computation", "data": {"label": "Process Logic"}},
            {"id": "n3", "type": "output", "data": {"label": "Output Result"}}
        ],
        "edges": [
            {"id": "e1", "source": "n1", "target": "n2"},
            {"id": "e2", "source": "n2", "target": "n3"}
        ]
    }
    
    for idx, t_info in enumerate(tasks_data, 1):
        match = [t for t in existing_tasks if t["title"] == t_info["title"]]
        if match:
            task = match[0]
            print(f"  [{idx}/15] Task (Existing): {task['title']} ({task['id']})")
        else:
            payload = {
                "title": t_info["title"],
                "description": t_info["description"],
                "theory": t_info["theory"],
                "concept_tag": t_info["concept_tag"],
                "starter_graph": starter_graph_mock,
                "test_cases": t_info["test_cases"],
                "due_date": "2026-12-15T23:59:59Z"
            }
            code, task = api_call(f"/classes/{primary_class['id']}/tasks", method="POST", payload=payload, token=primary_teacher["token"])
            if code not in (200, 201):
                raise RuntimeError(f"Failed to create task {t_info['title']}: {code} {task}")
            print(f"  [{idx}/15] Task (Created): {task['title']} ({task['id']})")
        tasks.append(task)
        
    # 6. Seed Student Activity: Questions & Hints for tasks
    print("\nSeeding Questions & Hints from Students...")
    for idx in range(min(15, len(tasks), len(students))):
        s = students[idx]
        t = tasks[idx]
        hint_payload = {
            "graph_snapshot": starter_graph_mock,
            "error_context": f"Student encountered an off-by-one or logic error in step {idx+1} for {t['title']}."
        }
        h_code, h_res = api_call(f"/tasks/{t['id']}/hints/question", method="POST", payload=hint_payload, token=s["token"])
        print(f"  Hint question for {s['name']} on {t['title']}: {h_code}")

    # 7. Seed 15 Grades and Feedback
    print("\nSeeding 15 Grades & Feedback from Teacher...")
    grades_sample = [98, 85, 92, 74, 90, 88, 95, 82, 100, 78, 89, 94, 87, 91, 96]
    feedback_sample = [
        "Flawless execution and optimal asymptotic complexity.",
        "Good implementation! Watch out for minor edge cases with null pointers.",
        "Clean modular graph layout and passes all hidden test suites.",
        "Functional, but high memory footprint. Consider reusing allocations.",
        "Great understanding of dynamic programming memoization.",
        "Solid recursion base conditions. Well documented.",
        "Very elegant pointer manipulations.",
        "Meets all specifications. Hint question was resolved nicely.",
        "Perfect score. Outstanding algorithmic design.",
        "Review stack empty checks to avoid IndexOutOfBounds in edge cases.",
        "Well structured graph. Passed all automated runs.",
        "Great speedup using binary search partition logic.",
        "Good graph traversal. Node connections were intuitive.",
        "Clean work. Good utilization of hash map frequency counts.",
        "Exceptional test coverage and modular decomposition."
    ]
    
    for idx in range(15):
        s = students[idx]
        t = tasks[idx % len(tasks)]
        grade_payload = {
            "grade": grades_sample[idx],
            "feedback": feedback_sample[idx]
        }
        g_code, g_res = api_call(
            f"/classes/{primary_class['id']}/tasks/{t['id']}/students/{s['user']['id']}/grade",
            method="PUT",
            payload=grade_payload,
            token=primary_teacher["token"]
        )
        print(f"  Graded {s['name']} on {t['title']}: {grades_sample[idx]}/100 (Status: {g_code})")

    # 8. Verify Class Analytics Endpoint
    print("\nVerifying Class Analytics...")
    a_code, a_res = api_call(f"/classes/{primary_class['id']}/analytics", token=primary_teacher["token"])
    print(f"Analytics status: {a_code}")
    if a_code == 200:
        totals = a_res.get("totals", {})
        students_list = a_res.get("students", [])
        print(f"  Totals: {totals}")
        print(f"  Total enrolled students in analytics: {len(students_list)}")
        print(f"  Insight generated: {a_res.get('insight', {}).get('summary', 'None')[:120]}...")

    print("\n--- Finished Seeding Successfully! ---")

if __name__ == "__main__":
    main()
