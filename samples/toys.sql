-- Who gets what this year?
SELECT c.name, t.title
FROM children AS c
JOIN toys AS t ON t.child_id = c.id
WHERE c.behaviour = 'nice'
ORDER BY c.name;

DELETE FROM coal_deliveries;
