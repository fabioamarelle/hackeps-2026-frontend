"""
Grade all 15 students across all tasks in CS101: Algorithmic Foundations (Live)
"""
import json
import urllib.request

BASE = 'https://hackeps-2026-backend.vercel.app'

login = json.loads(urllib.request.urlopen(urllib.request.Request(
    BASE + '/auth/login',
    data=json.dumps({'email':'prof.ada.lovelace@hackeps.edu','password':'HackEPS2026!'}).encode(),
    headers={'Content-Type':'application/json'}
)).read().decode())
token = login['token']
c_id = '4cd5fe1d-0fe4-48bf-b835-ec9560a21c1b'

tasks = json.loads(urllib.request.urlopen(urllib.request.Request(
    BASE + '/classes/' + c_id + '/tasks',
    headers={'Authorization': 'Bearer ' + token}
)).read().decode())

analytics = json.loads(urllib.request.urlopen(urllib.request.Request(
    BASE + '/classes/' + c_id + '/analytics',
    headers={'Authorization': 'Bearer ' + token}
)).read().decode())

students = analytics['students']
grades_base = [9.5, 8.8, 9.2, 8.0, 9.7, 7.9, 8.5, 9.0, 9.8, 8.4, 8.9, 9.1, 8.6, 9.3, 9.6]

print(f"Grading {len(students)} students across {len(tasks)} tasks...")
for t_idx, t in enumerate(tasks):
    task_id = t['id']
    task_title = t['title']
    for s_idx, s in enumerate(students):
        student_id = s['student_id']
        grade = round(min(10.0, max(5.0, grades_base[s_idx] - (t_idx * 0.3))), 1)
        fb = "Excellent solution for " + task_title + ". Optimal time & space complexity."
        
        req = urllib.request.Request(
            f"{BASE}/classes/{c_id}/tasks/{task_id}/students/{student_id}/grade",
            data=json.dumps({'grade': grade, 'feedback': fb}).encode(),
            headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token},
            method='PUT'
        )
        urllib.request.urlopen(req)

print("Done grading all students across all tasks!")
