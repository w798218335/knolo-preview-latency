# Jade paired schedule for After Rain on Wangxian Bridge

Finish both passes of each item before moving to the next one.

This serial run has 16 items. Read all times as elapsed milliseconds from queue start.
A preview can be shown. A hold goes to review. Both count as completed decisions.
Use the difference between the first arrival and the second send to measure the wait between passes.

~~~csv
call,item,pass,sent_ms,arrived_ms,ready_ms,decision
1,01,1,0.02,1368.97,,
2,01,2,1370.37,2378.50,2476.21,preview
3,02,1,2477.51,3567.30,,
4,02,2,3568.98,4673.50,4796.41,hold
5,03,1,4797.37,6030.71,,
6,03,2,6031.66,7666.42,7811.43,preview
7,04,1,7812.35,8831.02,,
8,04,2,8832.26,9883.32,9995.94,preview
9,05,1,9996.85,11061.36,,
10,05,2,11062.32,12149.99,12240.98,preview
11,06,1,12242.40,13294.26,,
12,06,2,13295.27,14314.34,14411.33,hold
13,07,1,14412.47,15400.64,,
14,07,2,15401.81,16430.05,16536.52,hold
15,08,1,16537.98,17544.71,,
16,08,2,17546.40,18579.74,18678.64,preview
17,09,1,18679.61,19667.69,,
18,09,2,19669.37,20667.62,20764.09,hold
19,10,1,20765.23,21823.12,,
20,10,2,21824.63,22914.58,23098.49,hold
21,11,1,23099.57,24077.17,,
22,11,2,24078.58,25103.23,25210.39,hold
23,12,1,25211.52,26268.92,,
24,12,2,26270.01,27305.37,27409.47,preview
25,13,1,27410.51,28416.73,,
26,13,2,28417.76,29482.40,29599.83,hold
27,14,1,29600.64,30609.55,,
28,14,2,30610.67,31597.32,31714.07,hold
29,15,1,31722.01,33346.00,,
30,15,2,33349.44,35352.70,35633.99,preview
31,16,1,35636.16,36955.22,,
32,16,2,36956.24,38237.36,38359.45,hold
~~~
