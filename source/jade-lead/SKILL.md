# Jade lead schedule for After Rain on Wangxian Bridge

Finish item 01 first. Run pass one for the remaining items. Then run their second passes.

This serial run has 16 items. Read all times as elapsed milliseconds from queue start.
A preview can be shown. A hold goes to review. Both count as completed decisions.
Use the difference between the first arrival and the second send to measure the wait between passes.

~~~csv
call,item,pass,sent_ms,arrived_ms,ready_ms,decision
1,01,1,0.02,1608.08,,
2,01,2,1613.84,4095.93,4232.29,preview
3,02,1,4233.28,5490.53,,
4,03,1,5494.68,6966.65,,
5,04,1,6977.68,8264.17,,
6,05,1,8266.01,9653.00,,
7,06,1,9655.93,10890.46,,
8,07,1,10891.71,12232.46,,
9,08,1,12239.94,13714.85,,
10,09,1,13716.03,14962.84,,
11,10,1,14964.08,16342.91,,
12,11,1,16344.44,17845.28,,
13,12,1,17846.82,19086.55,,
14,13,1,19087.80,20379.69,,
15,14,1,20381.01,21650.43,,
16,15,1,21651.93,22830.18,,
17,16,1,22831.55,24011.19,,
18,02,2,24012.09,25210.42,25367.02,hold
19,03,2,25367.85,26462.73,26572.90,preview
20,04,2,26573.69,29008.23,29806.13,preview
21,05,2,29807.78,31654.81,31886.96,preview
22,06,2,31888.96,33504.40,33755.45,hold
23,07,2,33756.74,35397.59,36247.57,hold
24,08,2,36249.05,37827.37,38075.67,preview
25,09,2,38078.15,39605.62,39764.00,hold
26,10,2,39768.21,41323.67,41561.47,hold
27,11,2,41563.19,43025.63,43230.82,hold
28,12,2,43232.17,45227.61,45576.85,preview
29,13,2,45577.61,47082.47,47191.92,hold
30,14,2,47192.92,48386.93,48536.91,hold
31,15,2,48537.82,49810.26,49959.95,preview
32,16,2,49961.01,51510.84,51663.60,hold
~~~
