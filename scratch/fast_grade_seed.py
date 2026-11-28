"""
Fast seeder for Grades & Analytics Verification.
"""

import json
import urllib.request
import urllib.error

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

def main():
    print("--- Running Fast Grade Seeder & Analytics Verification ---")
    
    # 1. Login teacher
    code, res = api_call("/auth/login", method="POST", payload={
        "email": "prof.ada.lovelace@hackeps.edu",
        "password": "HackEPS2026!"
    })
    if code != 200:
        raise RuntimeError(f"Teacher login failed: {code} {res}")
    
    teacher_token = res["token"]
    print(f"Logged in teacher: {res['user']['full_name']}")
    
    # 2. Get managed classes
    code, managed = api_call("/classes/managed", token=teacher_token)
    primary_class = managed[0]
    class_id = primary_class["id"]
    print(f"Primary class: {primary_class['name']} ({class_id})")
    
    # 3. Get tasks
    code, tasks = api_call(f"/classes/{class_id}/tasks", token=teacher_token)
    print(f"Retrieved {len(tasks)} tasks.")
    
    # 4. Get 15 student accounts
    student_names = [
        "Alex Rivera", "Maya Chen", "Liam Tanaka", "Sophia Rossi",
        "David Kim", "Emma Watson", "Noah Al-Mansoor", "Olivia Dupont",
        "Lucas Silva", "Chloe Lefebvre", "Ethan Schmidt", "Zoe Patel",
        "Gabriel Santos", "Mia Johansson", "Julian Becker"
    ]
    
    students = []
    for name in student_names:
        email = f"student.{name.lower().replace(' ', '.')}@hackeps.edu"
        c, s_res = api_call("/auth/login", method="POST", payload={"email": email, "password": "HackEPS2026!"})
        if c == 200:
            students.append(s_res["user"])
    
    print(f"Retrieved {len(students)} verified student profiles.")
    
    # 5. Submit 15 Grades
    grades_sample = [98, 85, 92, 74, 90, 88, 95, 82, 100, 78, 89, 94, 87, 91, 96]
    feedback_sample = [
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
    
    print("\nGrading 15 students...")
    for idx, (s, g, f) in enumerate(zip(students, grades_sample, feedback_sample), 1):
        target_task = tasks[idx % len(tasks)]
        g_code, g_res = api_call(
            f"/classes/{class_id}/tasks/{target_task['id']}/students/{s['id']}/grade",
            method="PUT",
            payload={"grade": g, "feedback": f},
            token=teacher_token
        )
        print(f"  [{idx}/15] Graded {s['full_name']} on '{target_task['title']}': {g}/100 -> Status: {g_code}")
    
    # 6. Verify Class Analytics
    print("\nVerifying Class Analytics...")
    a_code, a_res = api_call(f"/classes/{class_id}/analytics", token=teacher_token)
    print(f"Analytics Response Status: {a_code}")
    if a_code == 200:
        totals = a_res.get("totals", {})
        print(f"  Enrolled Students: {totals.get('total_students')}")
        print(f"  Active Tasks: {totals.get('total_tasks')}")
        print(f"  Avg Class Score: {totals.get('avg_grade')}%")
        print(f"  Submissions Count: {totals.get('total_submissions')}")
        print(f"  Student analytics rows: {len(a_res.get('students', []))}")
        insight = a_res.get("insight") or {}
        print(f"  AI Insight Summary: {insight.get('summary', 'Ready for live classes')}")
    
    print("\n--- Seeding and Analytics Verification Complete! ---")

if __name__ == "__main__":
    main()
