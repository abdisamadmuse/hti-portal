import test from "node:test"
import assert from "node:assert/strict"
import {load} from "./exam-test-utils.mjs"
const {gradingCoverage}=load("lib/grading-coverage")
const grade=(minimumPercentage,maximumPercentage,isActive=true)=>({minimumPercentage,maximumPercentage,isActive})
test("Inclusive percentage ranges flag gaps down to one hundredth",()=>{
const rows=[grade(0,59.99),grade("60.99","69.99"),grade(70.99,100)]
assert.deepEqual(gradingCoverage(rows).gaps,[{from:60,to:60.98},{from:70,to:70.98}])
assert.equal(gradingCoverage([grade(0,59.99),grade(60,69.99),grade(70,100)]).complete,true)
assert.deepEqual(gradingCoverage([grade(0,49.99),grade(50,50,false),grade(50.01,100)]).gaps,[{from:50,to:50}])
assert.deepEqual(gradingCoverage([grade(0,50),grade(50,100)]).overlaps,[{from:50,to:50}])
})
