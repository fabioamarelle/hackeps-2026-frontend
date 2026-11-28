"""
Verify and seed clean class with 15 students and tasks.
"""
import urllib.request
import json

BASE = 'https://hackeps-2026-backend.vercel.app'

def post(url, data, token=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    req = urllib.request.Request(url, data=json.dumps(data).encode(), headers=headers, method='POST')
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode())

def get(url, token=None):
    headers = {}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode())

# 1. Login teacher
t_login = post(f'{BASE}/auth/login', {'email': 'prof.ada.lovelace@hackeps.edu', 'password': 'HackEPS2026!'})
token = t_login['token']

# 2. Create clean class
new_class = post(f'{BASE}/classes', {'name': 'CS101: Algorithmic Foundations (Live)'}, token=token)
print(f"Created Class: {new_class['name']} (ID: {new_class['id']}, Join Code: {new_class['join_code']})")

# 3. Add tasks
tasks_data = [
    {"title": "Two Sum", "concept_tag": "hash_maps", "description": "Find 2 indices", "theory": "Hash table O(N)", "test_cases": []},
    {"title": "Valid Parentheses", "concept_tag": "stacks", "description": "Validate string brackets", "theory": "LIFO Stack", "test_cases": []},
    {"title": "Reverse Linked List", "concept_tag": "pointers", "description": "Reverse pointers in-place", "theory": "Pointer iteration", "test_cases": []}
]
for t in tasks_data:
    post(f"{BASE}/classes/{new_class['id']}/tasks", t, token=token)
print("Created 3 initial tasks.")

# 4. Enroll all 15 students
students = [
    "Alex Rivera", "Maya Chen", "Liam Tanaka", "Sophia Rossi",
    "David Kim", "Emma Watson", "Noah Al-Mansoor", "Olivia Dupont",
    "Lucas Silva", "Chloe Lefebvre", "Ethan Schmidt", "Zoe Patel",
    "Gabriel Santos", "Mia Johansson", "Julian Becker"
]

for name in students:
    email = f"student.{name.lower().replace(' ', '.')}@hackeps.edu"
    s_login = post(f'{BASE}/auth/login', {'email': email, 'password': 'HackEPS2026!'})
    post(f'{BASE}/classes/join', {'join_code': new_class['join_code']}, token=s_login['token'])

print(f"Enrolled all {len(students)} students.")

# 5. Check analytics
analytics = get(f"{BASE}/classes/{new_class['id']}/analytics", token=token)
print("\n--- Analytics Verified ---")
print("Totals:", json.dumps(analytics['totals'], indent=2))
print(f"Enrolled students in analytics table: {len(analytics['students'])}")
for idx, s in enumerate(analytics['students'], 1):
    print(f"  [{idx}] {s['full_name']} (ID: {s['student_id']})")
