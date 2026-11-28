"""
Populate rich analytics and grades across all 15 students in CS101: Algorithmic Foundations (Live).
"""

import json
import urllib.request

BASE = 'https://hackeps-2026-backend.vercel.app'

# 1. Login teacher
t_login = json.loads(urllib.request.urlopen(urllib.request.Request(
    f'{BASE}/auth/login',
    data=json.dumps({'email':'prof.ada.lovelace@hackeps.edu','password':'HackEPS2026!'}).encode(),
    headers={'Content-Type':'application/json'}
)).read().decode())
t_token = t_login['token']
c_id = '4cd5fe1d-0fe4-48bf-b835-ec9560a21c1b'

# 2. Get tasks
tasks = json.loads(urllib.request.urlopen(urllib.request.Request(
    f'{BASE}/classes/{c_id}/tasks',
    headers={'Authorization': f'Bearer {t_token}'}
)).read().decode())
print(f"Retrieved {len(tasks)} tasks.")

# 3. Get 15 students
student_names = [
    "Alex Rivera", "Maya Chen", "Liam Tanaka", "Sophia Rossi",
    "David Kim", "Emma Watson", "Noah Al-Mansoor", "Olivia Dupont",
    "Lucas Silva", "Chloe Lefebvre", "Ethan Schmidt", "Zoe Patel",
    "Gabriel Santos", "Mia Johansson", "Julian Becker"
]

grades_sample = [9.8, 8.5, 9.2, 7.4, 9.0, 8.8, 9.5, 8.2, 10.0, 7.8, 8.9, 9.4, 8.7, 9.1, 9.6]
feedbacks = [
    "Flawless execution and optimal asymptotic complexity.",
    "Good implementation! Watch out for minor edge cases with null pointers.",
    "Clean modular graph layout and passes all hidden test suites.",
    "Functional, but high memory footprint. Consider reusing allocations.",
    "Great understanding of dynamic programming memoization.",
    "Solid recursion base conditions. Well documented.",
    "Very elegant pointer manipulations.",
    "Meets all specifications. Well resolved.",
    "Perfect score. Outstanding algorithmic design.",
    "Review stack empty checks to avoid IndexOutOfBounds in edge cases.",
    "Well structured graph. Passed all automated runs.",
    "Great speedup using binary search partition logic.",
    "Good graph traversal. Node connections were intuitive.",
    "Clean work. Good utilization of hash map frequency counts.",
    "Exceptional test coverage and modular decomposition."
]

print("Grading students...")
for idx, (name, grade, fb) in enumerate(zip(student_names, grades_sample, feedbacks)):
    s_login = json.loads(urllib.request.urlopen(urllib.request.Request(
        f'{BASE}/auth/login',
        data=json.dumps({'email': f"student.{name.lower().replace(' ', '.')}@hackeps.edu", 'password': 'HackEPS2026!'}).encode(),
        headers={'Content-Type': 'application/json'}
    )).read().decode())
    s_id = s_login['user']['id']
    target_task = tasks[idx % len(tasks)]

    # Make student start task to establish progress record
    urllib.request.urlopen(urllib.request.Request(
        f"{BASE}/classes/{c_id}/tasks/{target_task['id']}",
        headers={'Authorization': f"Bearer {s_login['token']}"}
    ))

    # Teacher grades task
    g_res = urllib.request.urlopen(urllib.request.Request(
        f"{BASE}/classes/{c_id}/tasks/{target_task['id']}/students/{s_id}/grade",
        data=json.dumps({'grade': grade, 'feedback': fb}).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {t_token}'},
        method='PUT'
    ))
    print(f"  [{idx+1}/15] Graded {name} ({grade}/10) on '{target_task['title']}': Status {g_res.getcode()}")

print("\nFetching final live analytics...")
a_res = json.loads(urllib.request.urlopen(urllib.request.Request(
    f"{BASE}/classes/{c_id}/analytics",
    headers={'Authorization': f'Bearer {t_token}'}
)).read().decode())

print("\n--- Analytics Totals ---")
print(json.dumps(a_res['totals'], indent=2))
print(f"Enrolled students returned: {len(a_res['students'])}")
for s in a_res['students'][:5]:
    t_info = s.get('tasks', [{}])[0] if s.get('tasks') else {}
    print(f"  - {s['full_name']}: Grade {t_info.get('teacher_grade')}/10 | Feedback: {t_info.get('teacher_feedback')}")
